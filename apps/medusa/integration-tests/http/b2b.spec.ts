// Approved business accounts (PR #132): negotiated prices on Medusa customer
// groups and price lists, refused to anyone not approved, and quote to order
// at the agreed terms exactly once, invoiced on those terms. Runs on a throwaway Postgres database.
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { generateJwtToken, Modules } from "@medusajs/framework/utils"
import { convertDraftOrderWorkflow } from "@medusajs/medusa/core-flows"

import { b2b } from "../../src/b2b/accounts"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { address, adminSession, refused, type Api, type Headers } from "../helpers"

jest.setTimeout(240_000)

const RETAIL = 100
const NEGOTIATED = 80
const BULK = 70
const BULK_FROM = 10

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api
    let container: MedusaContainer
    let seeded: SeedResult
    let admin: Headers
    let store: Headers
    let variantId: string
    let productId: string
    let previousApprovalGroup: string | undefined

    beforeAll(() => {
      previousApprovalGroup = process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID
    })
    afterAll(() => {
      if (previousApprovalGroup === undefined) delete process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID
      else process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID = previousApprovalGroup
    })

    beforeEach(async () => {
      delete process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID
      container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Trade dining chair",
            handle: "trade-dining-chair",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Finish", values: ["Ash"] }],
            variants: [
              { title: "Ash", sku: "TRADE-ASH", manage_inventory: false, options: { Finish: "Ash" }, prices: [{ currency_code: "usd", amount: RETAIL }] },
            ],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      productId = product.id
      variantId = product.variants[0].id
    })

    async function customer(email: string) {
      const created = await container.resolve(Modules.CUSTOMER).createCustomers({ email, has_account: true })
      const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
        provider_identities: [{ provider: "better-auth", entity_id: created.id }],
        app_metadata: { customer_id: created.id },
      })
      const { jwtSecret } = container.resolve("configModule").projectConfig.http
      const token = generateJwtToken(
        { actor_id: created.id, actor_type: "customer", auth_identity_id: identity.id, app_metadata: { customer_id: created.id } },
        { secret: jwtSecret as string, expiresIn: "1h" },
      )
      return { id: created.id, headers: { headers: { ...store.headers, authorization: `Bearer ${token}` } } as Headers }
    }

    /** A business account with negotiated prices: NEGOTIATED each, BULK from BULK_FROM units. */
    async function account(name = "Hotel Moderne", body: Record<string, unknown> = {}) {
      const created = (await api.post("/admin/b2b/accounts", { name, payment_terms: "net_30", ...body }, admin)).data.account
      await api.post(
        "/admin/price-lists",
        {
          title: `${name} negotiated`,
          description: "Contract prices",
          type: "override",
          status: "active",
          rules: { "customer.groups.id": [created.customer_group_id] },
          prices: [
            { variant_id: variantId, currency_code: "usd", amount: NEGOTIATED },
            { variant_id: variantId, currency_code: "usd", amount: BULK, min_quantity: BULK_FROM },
          ],
        },
        admin,
      )
      return created as { id: string; customer_group_id: string; status: string }
    }

    const priceFor = async (headers: Headers) => {
      const { products } = (await api.get(`/store/products?id=${productId}&region_id=${seeded.regionId}&fields=*variants.calculated_price`, headers)).data
      return products[0].variants[0].calculated_price.calculated_amount as number
    }

    async function cartFor(headers: Headers, quantity = 1) {
      let cart = (await api.post("/store/carts", { region_id: seeded.regionId }, headers)).data.cart
      cart = (await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity }, headers)).data.cart
      cart = (await api.post(`/store/carts/${cart.id}`, { shipping_address: address("10001") }, headers)).data.cart
      return cart as { id: string; customer_id: string | null; items: { unit_price: number; quantity: number }[] }
    }

    async function checkout(cartId: string, headers: Headers) {
      await api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: seeded.shippingOptionId }, headers)
      const collection = (await api.post("/store/payment-collections", { cart_id: cartId }, headers)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, headers)
      return api.post(`/store/carts/${cartId}/complete`, {}, headers)
    }

    describe("negotiated prices", () => {
      it("prices an approved buyer at the account's price list, with bulk tiers, and everyone else at retail", async () => {
        const acct = await account()
        const buyer = await customer("buyer@hotel.test")
        const stranger = await customer("stranger@elsewhere.test")
        await api.post(`/admin/b2b/accounts/${acct.id}/buyers`, { customer_id: buyer.id, role: "buyer" }, admin)

        // Pending: the buyer is recorded but not in the group, so retail.
        expect(await priceFor(buyer.headers)).toBe(RETAIL)
        expect((await api.get("/store/b2b/account", buyer.headers)).data).toMatchObject({ account: { status: "pending", payment_terms: "net_30" }, role: "buyer" })

        await api.post(`/admin/b2b/accounts/${acct.id}/approve`, {}, admin)
        expect(await priceFor(buyer.headers)).toBe(NEGOTIATED)
        expect(await priceFor(store)).toBe(RETAIL)
        expect(await priceFor(stranger.headers)).toBe(RETAIL)
        expect((await api.get("/store/b2b/account", stranger.headers)).data).toEqual({ account: null })
        expect((await refused(api.get("/store/b2b/account", store))).status).toBe(401)

        const small = await cartFor(buyer.headers, 2)
        expect(small.customer_id).toBe(buyer.id)
        expect(small.items[0]!.unit_price).toBe(NEGOTIATED)
        const bulk = await cartFor(buyer.headers, BULK_FROM)
        expect(bulk.items[0]!.unit_price).toBe(BULK)
        const done = (await checkout(bulk.id, buyer.headers)).data
        expect(done.type).toBe("order")
        expect(done.order.item_subtotal).toBe(BULK * BULK_FROM)

        const retail = await cartFor(stranger.headers, BULK_FROM)
        expect(retail.items[0]!.unit_price).toBe(RETAIL)
      })

      it("refuses checkout at business prices once the account is suspended, and the customer cannot join the group themselves", async () => {
        const acct = await account()
        const buyer = await customer("buyer@hotel.test")
        await api.post(`/admin/b2b/accounts/${acct.id}/buyers`, { customer_id: buyer.id }, admin)
        await api.post(`/admin/b2b/accounts/${acct.id}/approve`, {}, admin)
        const cart = await cartFor(buyer.headers, 2)
        expect(cart.items[0]!.unit_price).toBe(NEGOTIATED)

        await api.post(`/admin/b2b/accounts/${acct.id}/suspend`, {}, admin)
        expect(await priceFor(buyer.headers)).toBe(RETAIL)
        const refusal = await refused(checkout(cart.id, buyer.headers))
        expect(refusal.data.message).toMatch(/business pricing no longer applies/)
        expect((await api.get(`/admin/orders?customer_id=${buyer.id}`, admin)).data.orders).toHaveLength(0)

        // The store API takes no group, and Medusa Admin's membership routes are
        // closed for business groups: only /admin/b2b/accounts moves buyers.
        await api.post("/store/customers/me", { groups: [{ id: acct.customer_group_id }] }, buyer.headers).catch(() => undefined)
        expect(await priceFor(buyer.headers)).toBe(RETAIL)
        const byGroup = await refused(api.post(`/admin/customer-groups/${acct.customer_group_id}/customers`, { add: [buyer.id] }, admin))
        expect(byGroup.status).toBe(400)
        expect(byGroup.data.message).toMatch(/belongs to a business account/)
        expect((await refused(api.post(`/admin/customers/${buyer.id}/customer-groups`, { add: [acct.customer_group_id] }, admin))).status).toBe(400)
        expect((await refused(api.delete(`/admin/customer-groups/${acct.customer_group_id}`, admin))).status).toBe(400)
        expect(await priceFor(buyer.headers)).toBe(RETAIL)
      })

      it("keeps the store-wide approval group in step with the account", async () => {
        const approval = await container.resolve(Modules.CUSTOMER).createCustomerGroups({ name: "Approved wholesale buyers" })
        process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID = approval.id
        const acct = await account()
        const buyer = await customer("buyer@hotel.test")
        await api.post(`/admin/b2b/accounts/${acct.id}/buyers`, { customer_id: buyer.id }, admin)
        expect((await api.get("/store/identity/business", buyer.headers)).data).toEqual({ enabled: true, approved: false })
        await api.post(`/admin/b2b/accounts/${acct.id}/approve`, {}, admin)
        expect((await api.get("/store/identity/business", buyer.headers)).data).toEqual({ enabled: true, approved: true })
        await api.delete(`/admin/b2b/accounts/${acct.id}/buyers/${buyer.id}`, admin)
        expect((await api.get("/store/identity/business", buyer.headers)).data).toEqual({ enabled: true, approved: false })
        expect(await priceFor(buyer.headers)).toBe(RETAIL)
        expect((await refused(api.post(`/admin/customer-groups/${approval.id}/customers`, { add: [buyer.id] }, admin))).status).toBe(400)
      })
    })

    describe("quote to order", () => {
      async function quoteDraft(acctBody: Record<string, unknown> = {}, quantity = BULK_FROM) {
        const acct = await account("Hotel Moderne", acctBody)
        const buyer = await customer("buyer@hotel.test")
        const approver = await customer("approver@hotel.test")
        await api.post(`/admin/b2b/accounts/${acct.id}/buyers`, { customer_id: buyer.id, role: "buyer" }, admin)
        await api.post(`/admin/b2b/accounts/${acct.id}/buyers`, { customer_id: approver.id, role: "approver" }, admin)
        await api.post(`/admin/b2b/accounts/${acct.id}/approve`, {}, admin)
        const { draft_order: draft } = (
          await api.post(
            "/admin/draft-orders",
            {
              customer_id: buyer.id,
              region_id: seeded.regionId,
              sales_channel_id: seeded.salesChannels.web,
              shipping_address: address("10001"),
              items: [{ variant_id: variantId, quantity }],
            },
            admin,
          )
        ).data
        return { acct, buyer, approver, draft }
      }

      async function quoted(acctBody: Record<string, unknown> = {}, quantity = BULK_FROM) {
        const { acct, buyer, approver, draft } = await quoteDraft(acctBody, quantity)
        const { quote } = (await api.post("/admin/b2b/quotes", { draft_order_id: draft.id, valid_days: 14 }, admin)).data
        return { acct, buyer, approver, draft, quote }
      }

      it("lets staff issue and withdraw from a prepared business draft, with each state re-read", async () => {
        const { buyer, draft } = await quoteDraft()
        const workspace = `/admin/b2b/quote-drafts/${draft.id}`
        const payload = { draft_order_id: draft.id, valid_days: 21, payment_terms: "net_15" }
        expect((await refused(api.get(workspace, store))).status).toBe(401)
        expect((await refused(api.get(workspace, buyer.headers))).status).toBe(401)
        expect((await refused(api.post("/admin/b2b/quotes", payload, buyer.headers))).status).toBe(401)
        const initial = await rawApi.get(workspace, admin)
        expect(initial.data).toEqual({ quote: null, terms: "net_30", can_withdraw: false })
        expect(initial.headers["cache-control"]).toBe("no-store")

        const issued = await api.post("/admin/b2b/quotes", payload, admin)
        expect(issued.status).toBe(201)
        const issuedQuote = issued.data.quote
        expect((await api.get(workspace, admin)).data).toMatchObject({
          can_withdraw: true,
          quote: { id: issuedQuote.id, draft_order_id: draft.id, status: "issued", payment_terms: "net_15", agreed_subtotal: BULK * BULK_FROM },
        })
        const customerView = (await api.get("/store/b2b/quotes", buyer.headers)).data
        expect(customerView.quotes).toEqual([expect.objectContaining({ id: issuedQuote.id, status: "issued", payment_terms: "net_15" })])
        const withdraw = `/admin/b2b/quotes/${issuedQuote.id}/withdraw`
        expect((await refused(api.post(withdraw, {}, buyer.headers))).status).toBe(401)
        await api.post(withdraw, {}, admin)
        expect((await api.get(workspace, admin)).data).toMatchObject({ can_withdraw: false, quote: { id: issuedQuote.id, status: "withdrawn" } })
        expect((await api.get(`/admin/draft-orders/${draft.id}`, admin)).data.draft_order.status).toBe("draft")
      })

      it("exposes a paged and minimized quote register only to signed-in staff", async () => {
        const { acct, buyer, quote } = await quoted()
        const route = "/admin/b2b/quote-register"
        expect((await refused(api.get(route, store))).status).toBe(401)
        expect((await refused(api.get(route, buyer.headers))).status).toBe(401)
        for (const query of ["status=unknown", "status=issued&status=withdrawn", "offset=1", "offset=10000", "account_id=%25"]) {
          expect((await refused(api.get(`${route}?${query}`, admin))).status).toBe(400)
        }
        const service = b2b(container)
        const quarantine = await service.createBusinessAccounts({
          name: "Different business", customer_group_id: "cgroup_quote_register_fixture", payment_terms: "prepaid",
        })
        const fixture = Array.from({ length: 26 }, (_, idx) => ({
          draft_order_id: `draft_quote_register_${idx}`,
          account_id: idx === 25 ? quarantine.id : acct.id,
          customer_id: buyer.id,
          currency_code: "usd",
          lines: { private: "never returned" },
          agreed_subtotal: 40,
          payment_terms: "net_30" as const,
          expires_at: new Date("2020-01-01"),
          status: idx === 24 ? "withdrawn" as const : "issued" as const,
          issued_by: "fixture-staff",
        }))
        await service.createB2BQuotes(fixture)
        const first = await rawApi.get(route, admin)
        expect(first.headers["cache-control"]).toBe("no-store")
        expect(first.data).toMatchObject({ count: 27, offset: 0, limit: 25 })
        expect(first.data.quotes).toHaveLength(25)
        expect(first.data.quotes[0]).toEqual({
          id: expect.any(String), draft_order_id: expect.any(String), order_id: null,
          account_name: expect.any(String), status: expect.any(String), payment_terms: "net_30", agreed_subtotal: 40, currency_code: "usd", expires_at: expect.any(String),
        })
        const second = (await api.get(`${route}?offset=25`, admin)).data
        const firstIds = first.data.quotes.map(({ id }: { id: string }) => id)
        expect(second.quotes).toHaveLength(2)
        expect(second.quotes.every(({ id }: { id: string }) => !firstIds.includes(id))).toBe(true)
        expect(second.quotes).toContainEqual(expect.objectContaining({ id: quote.id, status: "issued" }))
        const filtered = (await api.get(`${route}?status=withdrawn&account_id=${acct.id}`, admin)).data
        expect(filtered.count).toBe(1)
        expect(filtered.quotes).toEqual([expect.objectContaining({ account_name: "Hotel Moderne", status: "withdrawn" })])
        const other = (await api.get(`${route}?status=issued&account_id=${quarantine.id}`, admin)).data
        expect(other.count).toBe(1)
        expect(other.quotes).toEqual([expect.objectContaining({ account_name: "Different business", status: "expired" })])
      })

      it("converts the quote into one order at the agreed prices and terms, however often or concurrently it is accepted", async () => {
        const { buyer, approver, draft, quote } = await quoted()
        expect(quote).toMatchObject({ status: "issued", payment_terms: "net_30", agreed_subtotal: BULK * BULK_FROM })
        expect(quote.lines).toEqual([expect.objectContaining({ variant_id: variantId, title: expect.any(String), quantity: BULK_FROM, unit_price: BULK })])
        const buyerView = (await api.get("/store/b2b/quotes", buyer.headers)).data
        expect(buyerView.business).toEqual({ can_accept_quotes: false, po_required: false })
        expect(buyerView.quotes.map((q: { id: string }) => q.id)).toEqual([quote.id])
        expect((await api.get("/store/b2b/quotes", approver.headers)).data.business.can_accept_quotes).toBe(true)
        const unconverted = await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, { recover_only: true }, approver.headers))
        expect(unconverted.data.message).toMatch(/No completed order/)
        expect((await api.get(`/admin/draft-orders/${draft.id}`, admin)).data.draft_order.status).toBe("draft")

        // A plain buyer may read it but not commit the account.
        const denied = await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, {}, buyer.headers))
        expect(denied.status).toBe(400)
        expect(denied.data.message).toMatch(/approver or admin/)

        const attempts = await Promise.all(
          [0, 1, 2].map(() => api.post(`/store/b2b/quotes/${quote.id}/accept`, { po_number: "PO-7781" }, approver.headers)),
        )
        expect(attempts.map((a) => a.data.order_id)).toEqual([draft.id, draft.id, draft.id])
        expect(attempts.filter((a) => !a.data.replayed)).toHaveLength(1)
        const again = (await api.post(`/store/b2b/quotes/${quote.id}/accept`, {}, approver.headers)).data
        expect(again).toMatchObject({ order_id: draft.id, replayed: true })

        const orders = (await api.get(`/admin/orders?customer_id=${buyer.id}&fields=id,status,item_subtotal,metadata,*items`, admin)).data.orders
        expect(orders).toHaveLength(1)
        expect(orders[0]).toMatchObject({
          id: draft.id,
          status: "pending",
          item_subtotal: BULK * BULK_FROM,
          metadata: { b2b_quote_id: quote.id, payment_terms: "net_30", po_number: "PO-7781", accepted_by_customer_id: approver.id },
        })
        expect(orders[0].items).toEqual([expect.objectContaining({ unit_price: BULK, quantity: BULK_FROM })])
        const [stored] = await b2b(container).listB2BQuotes({ id: quote.id })
        expect(stored).toMatchObject({ status: "converted", order_id: draft.id, po_number: "PO-7781", accepted_by_customer_id: approver.id })
      })

      it("recovers a placed quote after expiry without changing its original terms", async () => {
        const { acct, buyer, approver, draft, quote } = await quoted({ po_required: true })
        // Model a process stop after converting the Medusa draft, before
        // quote status and invoice bookkeeping finish.
        await container.resolve(Modules.ORDER).updateOrders(draft.id, {
          metadata: {
            b2b_quote_id: quote.id,
            b2b_account_id: acct.id,
            payment_terms: quote.payment_terms,
            po_number: "PO-original",
            accepted_by_customer_id: approver.id,
          },
        })
        await convertDraftOrderWorkflow(container).run({ input: { id: draft.id } })
        expect((await api.get(`/admin/b2b/quote-drafts/${draft.id}`, admin)).data.can_withdraw).toBe(false)
        const withdrawal = await refused(api.post(`/admin/b2b/quotes/${quote.id}/withdraw`, {}, admin))
        expect(withdrawal.data.message).toMatch(/already an order/)
        await b2b(container).updateB2BQuotes({ id: quote.id, expires_at: new Date(Date.now() - 1000) })
        await api.post(`/admin/b2b/accounts/${acct.id}/suspend`, {}, admin)
        await api.delete(`/admin/b2b/accounts/${acct.id}/buyers/${buyer.id}`, admin)
        const outsider = await customer("outsider@elsewhere.test")
        expect((await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, {}, outsider.headers))).status).toBe(404)

        const recovered = (await api.post(`/store/b2b/quotes/${quote.id}/accept`, { po_number: "PO-retry", recover_only: true }, approver.headers)).data
        expect(recovered).toMatchObject({
          order_id: draft.id,
          replayed: true,
          quote: { status: "converted", po_number: "PO-original" },
          invoice: { quote_id: quote.id, order_id: draft.id, po_number: "PO-original" },
        })
        const again = (await api.post(`/store/b2b/quotes/${quote.id}/accept`, {}, approver.headers)).data
        expect(again.invoice.id).toBe(recovered.invoice.id)
        const [stored] = await b2b(container).listB2BQuotes({ id: quote.id })
        expect(stored).toMatchObject({ accepted_by_customer_id: approver.id })
      })

      it("issues one numbered invoice per accepted quote, due on its terms, and reconciles it with the order's payments", async () => {
        const { acct, buyer, approver, draft, quote } = await quoted()
        const accepted = (await api.post(`/store/b2b/quotes/${quote.id}/accept`, { po_number: "PO-9001" }, approver.headers)).data
        expect(accepted.invoice).toMatchObject({ number: "INV-000001", quote_id: quote.id, order_id: draft.id, payment_terms: "net_30", po_number: "PO-9001" })
        const issued = new Date(accepted.invoice.issued_at).getTime()
        expect(new Date(accepted.invoice.due_at).getTime() - issued).toBe(30 * 24 * 60 * 60_000)
        // A repeat accept answers the same invoice.
        expect((await api.post(`/store/b2b/quotes/${quote.id}/accept`, {}, approver.headers)).data.invoice.id).toBe(accepted.invoice.id)

        const { order } = (await api.get(`/admin/orders/${draft.id}?fields=id,total,*payment_collections`, admin)).data
        expect(accepted.invoice.amount).toBe(order.total)
        let [standing] = (await api.get(`/admin/b2b/invoices?account_id=${acct.id}`, admin)).data.invoices
        expect(standing).toMatchObject({ status: "open", paid: 0, balance: order.total, order_total: order.total, discrepancies: [] })

        // The buyers of the account see it; another customer sees none.
        const mine = (await api.get("/store/b2b/invoices", buyer.headers)).data.invoices
        expect(mine).toEqual([expect.objectContaining({ id: accepted.invoice.id, number: "INV-000001", status: "open", balance: order.total })])
        const stranger = await customer("stranger@elsewhere.test")
        expect((await api.get("/store/b2b/invoices", stranger.headers)).data.invoices).toEqual([])
        expect((await refused(api.get("/store/b2b/invoices", store))).status).toBe(401)

        // Past the due date and unpaid, it is overdue.
        await b2b(container).updateB2BInvoices({ id: accepted.invoice.id, due_at: new Date(Date.now() - 1000) })
        ;[standing] = (await api.get(`/admin/b2b/invoices?account_id=${acct.id}`, admin)).data.invoices
        expect(standing.status).toBe("overdue")

        // Staff record the payment in Medusa Admin; the invoice is then paid.
        let collectionId = order.payment_collections?.[0]?.id as string | undefined
        if (!collectionId) collectionId = (await api.post("/admin/payment-collections", { order_id: draft.id, amount: order.total }, admin)).data.payment_collection.id
        await api.post(`/admin/payment-collections/${collectionId}/mark-as-paid`, { order_id: draft.id }, admin)
        ;[standing] = (await api.get(`/admin/b2b/invoices?account_id=${acct.id}`, admin)).data.invoices
        expect(standing).toMatchObject({ status: "paid", paid: order.total, balance: 0, discrepancies: [] })
        const register = "/admin/b2b/invoice-register"
        expect((await refused(api.get(register, store))).status).toBe(401)
        expect((await refused(api.get(register, buyer.headers))).status).toBe(401)
        for (const query of ["offset=-1", "offset=1", "offset=10000", "offset=0&offset=25", "account_id=%25"]) {
          expect((await refused(api.get(`${register}?${query}`, admin))).status).toBe(400)
        }
        const registered = await rawApi.get(`${register}?account_id=${acct.id}`, admin)
        expect(registered.headers["cache-control"]).toBe("no-store")
        expect(registered.data).toEqual({ count: 1, offset: 0, limit: 25, invoices: [{
          id: accepted.invoice.id, number: "INV-000001", account_name: "Hotel Moderne", order_id: draft.id,
          currency_code: "usd", amount: order.total, paid: order.total, balance: 0, status: "paid",
          due_at: expect.any(String), discrepancy_count: 0,
        }] })

        // An invoice that no longer matches its order is reported.
        await b2b(container).updateB2BInvoices({ id: accepted.invoice.id, amount: order.total + 1 })
        ;[standing] = (await api.get(`/admin/b2b/invoices?account_id=${acct.id}`, admin)).data.invoices
        expect(standing.discrepancies).toEqual([expect.stringMatching(/its order totals/)])
        const [different] = (await api.get(register, admin)).data.invoices
        expect(different).toMatchObject({ status: "overdue", paid: order.total, balance: 1, discrepancy_count: 1 })

        // Historical rows whose original orders no longer exist cannot report
        // a guessed unpaid amount or an order link. They page alongside real orders.
        await b2b(container).createB2BInvoices(Array.from({ length: 25 }, (_, n) => ({
          number: `INV-FIXTURE-${n}`, account_id: acct.id, quote_id: `quote_fixture_${n}`, order_id: `order_fixture_${n}`,
          currency_code: "usd", amount: 55, payment_terms: "net_30" as const, po_number: "PRIVATE-REF",
          issued_at: new Date("2020-01-01"), due_at: new Date("2020-01-31"),
        })))
        const page = (await api.get(register, admin)).data
        expect(page).toMatchObject({ count: 26, offset: 0, limit: 25 })
        expect(page.invoices).toHaveLength(25)
        expect(page.invoices[0]).toMatchObject({ id: accepted.invoice.id, order_id: draft.id, discrepancy_count: 1 })
        const next = (await api.get(`${register}?offset=25`, admin)).data
        expect(next.invoices).toEqual([{
          id: expect.any(String), number: expect.stringMatching(/^INV-FIXTURE-/), account_name: "Hotel Moderne",
          order_id: null, currency_code: "usd", amount: 55, paid: null, balance: null, status: "unavailable",
          due_at: expect.any(String), discrepancy_count: 1,
        }])
      })

      it("refuses an acceptance that would not be at the agreed terms", async () => {
        const { acct, buyer, approver, draft, quote } = await quoted({ po_required: true })
        const outsider = await customer("outsider@elsewhere.test")
        expect((await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, { po_number: "PO-1" }, outsider.headers))).status).toBe(404)
        expect((await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, {}, approver.headers))).data.message).toMatch(/purchase-order number/)
        expect((await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, { po_number: "<script>" }, approver.headers))).status).toBe(400)

        await api.post(`/admin/b2b/accounts/${acct.id}/suspend`, {}, admin)
        expect((await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, { po_number: "PO-1" }, approver.headers))).data.message).toMatch(/not approved/)
        await api.post(`/admin/b2b/accounts/${acct.id}/approve`, {}, admin)

        // The buyer it was priced for leaves the account.
        await api.delete(`/admin/b2b/accounts/${acct.id}/buyers/${buyer.id}`, admin)
        expect((await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, { po_number: "PO-1" }, approver.headers))).data.message).toMatch(/no longer buys/)
        await api.post(`/admin/b2b/accounts/${acct.id}/buyers`, { customer_id: buyer.id }, admin)

        // The draft order changes after the quote was issued.
        await container.resolve(Modules.ORDER).updateOrderLineItems([{ selector: { id: quote.lines[0].item_id }, data: { unit_price: 1 } }] as never)
        expect((await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, { po_number: "PO-1" }, approver.headers))).data.message).toMatch(/a price changed/)
        expect((await api.get(`/admin/draft-orders/${draft.id}`, admin)).data.draft_order.status).toBe("draft")
      })

      it("refuses an expired or withdrawn quote, and a draft order that is not a buyer's", async () => {
        const { approver, quote } = await quoted()
        await b2b(container).updateB2BQuotes({ id: quote.id, expires_at: new Date(Date.now() - 1000) })
        expect((await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, {}, approver.headers))).data.message).toMatch(/expired/)
        expect((await api.post(`/admin/b2b/quotes/${quote.id}/withdraw`, {}, admin)).data.quote.status).toBe("withdrawn")
        expect((await refused(api.post(`/store/b2b/quotes/${quote.id}/accept`, {}, approver.headers))).data.message).toMatch(/withdrawn/)

        const retailDraft = (
          await api.post(
            "/admin/draft-orders",
            { email: "walkin@atelier.test", region_id: seeded.regionId, sales_channel_id: seeded.salesChannels.web, items: [{ variant_id: variantId, quantity: 1 }] },
            admin,
          )
        ).data.draft_order
        expect((await refused(api.post("/admin/b2b/quotes", { draft_order_id: retailDraft.id }, admin))).status).toBe(400)
        expect((await refused(api.post("/admin/b2b/quotes", { draft_order_id: quote.draft_order_id }, admin))).status).toBe(422)
      })
    })
  },
})
