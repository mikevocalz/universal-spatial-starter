// Loyalty and marketing against real Medusa orders, refunds and carts on
// PostgreSQL: a signed-in customer joins through the Store API, a real
// checkout earns once via order.placed, real refunds (Medusa's
// refundPaymentWorkflow on the system provider) reverse through
// payment.refunded, and the abandoned-cart job only reminds opted-in
// customers about bags that never became orders, once each. No provider is
// called: the messaging port is a recording test double.
import { asValue } from "@medusajs/framework/awilix"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules, generateJwtToken } from "@medusajs/framework/utils"
import { capturePaymentWorkflow, refundPaymentWorkflow } from "@medusajs/medusa/core-flows"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { runMarketingAutomation } from "../../src/jobs/marketing-automation"
import { earnForPlacedOrder, ledgerDb, loyalty } from "../../src/loyalty/medusa"
import { STORE_CREDIT_PORT } from "../../src/loyalty/ports"
import { MARKETING_MESSAGE_PORT, type MarketingMessage } from "../../src/marketing/ports"
import { detectAbandonedCarts, dispatchMarketingSends } from "../../src/marketing/sends"
import migrate from "../../src/migration-scripts/loyalty-ledger"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { adminSession, eventQueueDrained, refused, type Headers } from "../helpers"

jest.setTimeout(240_000)

const MERCHANT = "atelier_web"

/**
 * Retries an assertion until it holds (30 s at most). order.placed and
 * payment.refunded are released after their workflow commits, so the queue
 * can be empty for a moment before the event job exists; polling the outcome
 * is what commerce.spec.ts does for its order.placed subscriber too.
 */
async function eventually(assertion: () => Promise<void>, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    try {
      return await assertion()
    } catch (error) {
      if (Date.now() > deadline) throw error
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
}

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    let container: MedusaContainer
    let seeded: SeedResult
    let staff: Headers
    let variantId: string
    const sent: MarketingMessage[] = []

    const store = () => ({ headers: { "x-publishable-api-key": seeded.publishableKeys.web } })
    const appStore = () => ({ headers: { "x-publishable-api-key": seeded.publishableKeys.app } })
    const asCustomer = (token: string, base = store()) => ({ headers: { ...base.headers, authorization: `Bearer ${token}` } })

    async function customerToken(email: string): Promise<{ id: string; token: string }> {
      const customer = await container.resolve(Modules.CUSTOMER).createCustomers({ email, has_account: true })
      const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
        provider_identities: [{ provider: "emailpass", entity_id: email }],
        app_metadata: { customer_id: customer.id },
      })
      const { jwtSecret } = container.resolve("configModule").projectConfig.http
      const token = generateJwtToken(
        { actor_id: customer.id, actor_type: "customer", auth_identity_id: identity.id, app_metadata: { customer_id: customer.id } },
        { secret: jwtSecret, expiresIn: "1h" },
      )
      return { id: customer.id, token }
    }

    async function bag(token: string, quantity = 1): Promise<string> {
      const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, asCustomer(token))).data.cart
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity }, asCustomer(token))
      return cart.id
    }

    async function checkout(token: string | null, cartId: string): Promise<{ id: string; total: number; item_subtotal: number }> {
      const as = (t: string | null) => (t ? asCustomer(t) : store())
      await api.post(`/store/carts/${cartId}`, {
        shipping_address: { first_name: "Ada", last_name: "Member", address_1: "1 Main Street", city: "New York", province: "NY", postal_code: "10001", country_code: "us" },
      }, as(token))
      await api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: seeded.shippingOptionId }, as(token))
      const collection = (await api.post("/store/payment-collections", { cart_id: cartId }, as(token))).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, as(token))
      const completed = (await api.post(`/store/carts/${cartId}/complete`, {}, as(token))).data
      expect(completed.type).toBe("order")
      return completed.order
    }

    async function paymentOf(orderId: string): Promise<{ id: string; amount: number }> {
      const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "order", fields: ["payment_collections.payments.id", "payment_collections.payments.amount"], filters: { id: orderId },
      })
      return (data[0] as { payment_collections: { payments: { id: string; amount: number }[] }[] }).payment_collections[0]!.payments[0]!
    }

    const ageCart = (cartId: string, minutes: number) =>
      ledgerDb(container).raw(`update cart set updated_at = now() - (? * interval '1 minute') where id = ?`, [minutes, cartId])

    beforeEach(async () => {
      container = getContainer()
      seeded = await seedStore(container)
      await migrate({ container })
      staff = await adminSession(container)
      sent.length = 0
      container.register(MARKETING_MESSAGE_PORT, asValue({
        async enqueue(_trx: unknown, message: MarketingMessage) {
          sent.push(message)
          return { id: message.occurrenceId }
        },
      }))
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (await api.post("/admin/products", {
        title: "Oslo side table", handle: "oslo-side-table", status: "published", shipping_profile_id: profile!.id,
        options: [{ title: "Material", values: ["Oak"] }],
        variants: [{ title: "Oak", sku: "OSLO-SIDE", manage_inventory: false, options: { Material: "Oak" }, prices: [{ currency_code: "usd", amount: 40 }] }],
        sales_channels: [{ id: seeded.salesChannels.web }],
      }, staff)).data.product
      variantId = product.variants[0].id
      const saved = await api.post("/admin/loyalty/programs", {
        merchant_id: MERCHANT, sales_channel_id: seeded.salesChannels.web, enabled: true, policy_version: "launch",
        currency_code: "usd", points_per_unit: 10, expiry_days: 365, points_per_credit_unit: 100, min_redeem_points: 100,
        tiers: [{ code: "silver", min_lifetime_points: 1000, earn_multiplier_percent: 125 }], abandoned_cart_after_minutes: 60,
      }, staff)
      expect(saved.data.program.merchant_id).toBe(MERCHANT)
    })

    it("earns once for a real order, reverses real refunds and cancellations, and the history matches the ledger", async () => {
      const ada = await customerToken("ada.member@atelier.test")
      // Not a member yet: the program is visible but nothing earns.
      expect((await api.get("/store/identity/loyalty", asCustomer(ada.token))).data.account.membership.status).toBe("none")
      expect((await api.post("/store/identity/loyalty/membership", {}, asCustomer(ada.token))).data.membership.status).toBe("active")

      const order = await checkout(ada.token, await bag(ada.token, 2))
      const earned = Math.floor(order.item_subtotal * 10)
      expect(earned).toBe(800)
      const balance = async () => (await api.get("/store/identity/loyalty", asCustomer(ada.token))).data.account.balance
      await eventually(async () => expect(await balance()).toBe(earned))
      await eventQueueDrained(container)
      let view = (await api.get("/store/identity/loyalty", asCustomer(ada.token))).data
      expect(view.account.balance).toBe(earned)
      expect(view.account.history).toEqual([expect.objectContaining({ kind: "earn", points: earned, order_id: order.id })])
      expect(view.account.history[0].idempotency_key).toBeUndefined()

      // A redelivered order.placed is a no-op.
      await container.resolve(Modules.EVENT_BUS).emit({ name: "order.placed", data: { id: order.id } })
      await eventQueueDrained(container)
      expect((await api.get("/store/identity/loyalty", asCustomer(ada.token))).data.account.balance).toBe(earned)

      // Capture, then refund a quarter of the order total through Medusa.
      const payment = await paymentOf(order.id)
      await capturePaymentWorkflow(container).run({ input: { payment_id: payment.id } })
      await refundPaymentWorkflow(container).run({ input: { payment_id: payment.id, amount: order.total / 4 } })
      await eventually(async () => expect(await balance()).toBe(earned - earned / 4))
      view = (await api.get("/store/identity/loyalty", asCustomer(ada.token))).data
      expect(view.account.balance).toBe(earned - earned / 4)
      expect(view.account.history[0]).toMatchObject({ kind: "reversal", points: -earned / 4, order_id: order.id })

      // Refunding the rest reverses the rest, and a replayed refund event changes nothing.
      await refundPaymentWorkflow(container).run({ input: { payment_id: payment.id, amount: (order.total * 3) / 4 } })
      await eventually(async () => expect(await balance()).toBe(0))
      await container.resolve(Modules.EVENT_BUS).emit({ name: "payment.refunded", data: { id: payment.id } })
      await eventQueueDrained(container)
      expect(await balance()).toBe(0)

      // A second order, cancelled before capture, gives back everything it earned.
      const second = await checkout(ada.token, await bag(ada.token, 1))
      await eventually(async () => expect(await balance()).toBe(400))
      await api.post(`/admin/orders/${second.id}/cancel`, {}, staff)
      await eventually(async () => expect(await balance()).toBe(0))
      view = (await api.get("/store/identity/loyalty", asCustomer(ada.token))).data
      expect(view.account.balance).toBe(0)
      expect(view.account.history[0]).toMatchObject({ kind: "reversal", points: -400, order_id: second.id })

      // Staff see the same account, balanced, through the CRM read contract.
      const admin = (await api.get(`/admin/loyalty/customers/${ada.id}?merchant_id=${MERCHANT}`, staff)).data
      expect(admin.ledger_check).toEqual({ balanced: true, problems: [] })
      expect(admin.account.history.reduce((sum: number, e: { points: number }) => sum + e.points, 0)).toBe(admin.account.balance)
    })

    it("does not earn for guests or another store's channel, and keeps the account private", async () => {
      const bea = await customerToken("bea.member@atelier.test")
      await api.post("/store/identity/loyalty/membership", {}, asCustomer(bea.token))
      // A guest checkout of the same product completes, and earns nothing anywhere.
      const guestCart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@atelier.test" }, store())).data.cart
      await api.post(`/store/carts/${guestCart.id}/line-items`, { variant_id: variantId, quantity: 1 }, store())
      const guestOrder = await checkout(null, guestCart.id)
      expect(await earnForPlacedOrder(container, guestOrder.id)).toEqual({ created: false, skipped: "not_a_member" })
      await eventQueueDrained(container)
      // The app channel has no program: its key gets a 404, not someone else's program.
      expect((await refused(api.get("/store/identity/loyalty", asCustomer(bea.token, appStore())))).status).toBe(404)
      expect((await refused(api.get("/store/identity/loyalty", store()))).status).toBe(401)
      const { rows } = await ledgerDb(container).raw(`select count(*)::int as n from loyalty_ledger_entry where merchant_id = ?`, [MERCHANT])
      expect(rows[0]).toEqual({ n: 0 })
    })

    it("redeems over the Store API without overspending, and gives points back when credit is unavailable", async () => {
      const cy = await customerToken("cy.member@atelier.test")
      await api.post("/store/identity/loyalty/membership", {}, asCustomer(cy.token))
      await loyalty(container).adjust({ merchantId: MERCHANT, customerId: cy.id, points: 1000, key: "welcome", note: "welcome", occurredAt: new Date() })

      // No store-credit adapter (#124) registered: refused, and the points come back.
      const unavailable = await refused(api.post("/store/identity/loyalty/redemptions", { points: 500, idempotency_key: "r-unavailable" }, asCustomer(cy.token)))
      expect(unavailable.status).toBe(400)
      expect((await api.get("/store/identity/loyalty", asCustomer(cy.token))).data.account.balance).toBe(1000)

      container.register(STORE_CREDIT_PORT, asValue({ issue: async (i: { idempotencyKey: string }) => ({ reference: i.idempotencyKey }) }))
      const attempts = await Promise.allSettled(Array.from({ length: 5 }, (_, i) =>
        api.post("/store/identity/loyalty/redemptions", { points: 300, idempotency_key: `r${i}` }, asCustomer(cy.token))))
      expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(3)
      for (const lost of attempts.filter((a): a is PromiseRejectedResult => a.status === "rejected")) {
        expect(lost.reason.response.status).toBe(400)
      }
      expect((await api.get("/store/identity/loyalty", asCustomer(cy.token))).data.account.balance).toBe(100)

      // Leaving forfeits the rest once; rejoining starts at zero.
      expect((await api.delete("/store/identity/loyalty/membership", asCustomer(cy.token))).data.forfeited_points).toBe(100)
      expect((await api.delete("/store/identity/loyalty/membership", asCustomer(cy.token))).data.forfeited_points).toBe(0)
      expect((await refused(api.post("/store/identity/loyalty/redemptions", { points: 100, idempotency_key: "late" }, asCustomer(cy.token)))).status).toBe(400)
      expect((await api.get(`/admin/loyalty/customers/${cy.id}?merchant_id=${MERCHANT}`, staff)).data.ledger_check.balanced).toBe(true)
    })

    it("reminds opted-in customers about abandoned bags once, never after the order, never after opt-out", async () => {
      const dee = await customerToken("dee.member@atelier.test")
      const eli = await customerToken("eli.member@atelier.test")

      const deeCart = await bag(dee.token)
      const eliCart = await bag(eli.token)
      await ageCart(deeCart, 120)
      await ageCart(eliCart, 120)

      // No marketing consent yet (transactional consent is irrelevant): nothing.
      expect(await runMarketingAutomation(container)).toEqual({ detected: 0, enqueued: 0, suppressed: 0, held: 0 })

      await api.post("/store/identity/marketing-consent", { opted_in: true }, asCustomer(dee.token))
      await api.post("/store/identity/marketing-consent", { opted_in: true }, asCustomer(eli.token))
      expect((await api.get("/store/identity/marketing-consent", asCustomer(dee.token))).data.marketing_consent.status).toBe("opted_in")

      // Eli checks out before the job runs: the bag is no longer abandoned.
      await checkout(eli.token, eliCart)
      await eventQueueDrained(container)
      const first = await runMarketingAutomation(container)
      expect(first).toMatchObject({ detected: 1, enqueued: 1 })
      expect(sent).toEqual([{ kind: "abandoned_cart", merchantId: MERCHANT, customerId: dee.id, subjectId: deeCart, occurrenceId: `abandoned_cart:${deeCart}` }])

      // Running again, or concurrently, sends nothing twice.
      await Promise.all([runMarketingAutomation(container), runMarketingAutomation(container)])
      expect(sent).toHaveLength(1)

      // A reminder recorded, then the bag checked out: order.placed suppresses it, so dispatch sends nothing.
      const deeCart2 = await bag(dee.token)
      await ageCart(deeCart2, 90)
      expect(await detectAbandonedCarts(container)).toBe(1)
      await checkout(dee.token, deeCart2)
      const sendFor = async (cartId: string) =>
        (await ledgerDb(container).raw(`select status, reason from marketing_send where subject_id = ?`, [cartId])).rows[0]
      await eventually(async () => expect(await sendFor(deeCart2)).toEqual({ status: "suppressed", reason: "order_completed" }))
      expect(await dispatchMarketingSends(container)).toEqual({ enqueued: 0, suppressed: 0, held: 0 })
      expect(sent).toHaveLength(1)

      // Opt-out: pending sends are suppressed and campaigns skip the customer.
      const deeCart3 = await bag(dee.token)
      await ageCart(deeCart3, 90)
      await api.post("/admin/loyalty/campaigns", { merchant_id: MERCHANT, campaign_id: "spring", send_after: new Date(Date.now() + 3_600_000).toISOString() }, staff)
      await api.post("/store/identity/marketing-consent", { opted_in: false }, asCustomer(dee.token))
      const afterOptOut = await runMarketingAutomation(container, new Date(Date.now() + 7_200_000))
      expect(afterOptOut.enqueued).toBe(1) // Eli's campaign copy only.
      expect(sent.map((m) => [m.kind, m.customerId])).toEqual([["abandoned_cart", dee.id], ["campaign", eli.id]])
      const campaign = (await api.post("/admin/loyalty/campaigns", { merchant_id: MERCHANT, campaign_id: "spring" }, staff)).data
      expect(campaign).toEqual({ audience: 1, created: 0 })
    })

    it("keeps a reminder pending when the messaging port fails, and sends it once on the next run", async () => {
      const fay = await customerToken("fay.member@atelier.test")
      await api.post("/store/identity/marketing-consent", { opted_in: true }, asCustomer(fay.token))
      const cart = await bag(fay.token)
      await ageCart(cart, 120)
      let failures = 1
      container.register(MARKETING_MESSAGE_PORT, asValue({
        async enqueue(_trx: unknown, message: MarketingMessage) {
          if (failures-- > 0) throw new Error("outbox unavailable")
          sent.push(message)
          return { id: message.occurrenceId }
        },
      }))
      expect(await runMarketingAutomation(container)).toEqual({ detected: 1, enqueued: 0, suppressed: 0, held: 1 })
      const { rows: [pending] } = await ledgerDb(container).raw(`select status from marketing_send where subject_id = ?`, [cart])
      expect(pending).toEqual({ status: "pending" })
      expect(await runMarketingAutomation(container)).toEqual({ detected: 0, enqueued: 1, suppressed: 0, held: 0 })
      expect(await runMarketingAutomation(container)).toEqual({ detected: 0, enqueued: 0, suppressed: 0, held: 0 })
      expect(sent.map((m) => m.subjectId)).toEqual([cart])
    })
  },
})
