// Marketplace vendors (PR #132): a vendor reaches only its own products and
// its own lines of an order, ships them separately, signs in only through a
// staff invite, and the commission ledger accrues on order.placed, reverses
// on received returns and cancellation, and reconciles. Runs on a throwaway Postgres database. No payouts exist.
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { generateJwtToken, Modules } from "@medusajs/framework/utils"

import { accrueOrder, reverseCanceledOrder, reverseReturn } from "../../src/marketplace/ledger"
import { marketplace } from "../../src/marketplace/vendors"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { address, adminSession, eventQueueDrained, refused, type Api, type Headers } from "../helpers"

jest.setTimeout(240_000)

/**
 * Waits for a subscriber's effect. Medusa publishes a workflow's events after
 * it answers, so an empty queue right after the request does not yet mean the
 * event was handled; the queue drains and the condition must hold.
 */
async function until(container: MedusaContainer, condition: () => Promise<boolean>, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    await eventQueueDrained(container)
    if (await condition()) return
    if (Date.now() > deadline) throw new Error("the subscriber's effect did not appear in time")
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api
    let container: MedusaContainer
    let seeded: SeedResult
    let admin: Headers
    let store: Headers

    beforeEach(async () => {
      container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
    })

    async function product(handle: string, amount: number) {
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const created = (
        await api.post(
          "/admin/products",
          {
            title: handle,
            handle,
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Size", values: ["One"] }],
            variants: [{ title: "One", sku: handle.toUpperCase(), manage_inventory: false, options: { Size: "One" }, prices: [{ currency_code: "usd", amount }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      return { id: created.id as string, variantId: created.variants[0].id as string }
    }

    async function vendor(handle: string, rate: number, email: string) {
      const created = (await api.post("/admin/marketplace/vendors", { handle, name: handle, commission_rate_bps: rate }, admin)).data.vendor
      const person = (await api.post(`/admin/marketplace/vendors/${created.id}/admins`, { email }, admin)).data.vendor_admin
      const { jwtSecret } = container.resolve("configModule").projectConfig.http
      const token = generateJwtToken({ actor_id: person.id, actor_type: "vendor", auth_identity_id: "", app_metadata: {} }, { secret: jwtSecret as string, expiresIn: "1h" })
      return { id: created.id as string, headers: { headers: { authorization: `Bearer ${token}` } } as Headers }
    }

    async function placeOrder(items: { variant_id: string; quantity: number }[]) {
      let cart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@atelier.test" }, store)).data.cart
      for (const item of items) cart = (await api.post(`/store/carts/${cart.id}/line-items`, item, store)).data.cart
      await api.post(`/store/carts/${cart.id}`, { shipping_address: address("10001") }, store)
      await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: seeded.shippingOptionId }, store)
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
      const done = (await api.post(`/store/carts/${cart.id}/complete`, {}, store)).data
      expect(done.type).toBe("order")
      return done.order as { id: string; items: { id: string; product_id: string; quantity: number }[] }
    }

    it("keeps each vendor to its own products, lines and fulfillments, and accrues, reverses and reconciles commission", async () => {
      const lamp = await product("atelier-lamp", 200)
      const rug = await product("atelier-rug", 99.99)
      const house = await product("atelier-house-vase", 50)
      const a = await vendor("lumen", 1500, "ops@lumen.test")
      const b = await vendor("weave", 1000, "ops@weave.test")
      await api.post(`/admin/marketplace/vendors/${a.id}/products`, { product_ids: [lamp.id] }, admin)
      await api.post(`/admin/marketplace/vendors/${b.id}/products`, { product_ids: [rug.id] }, admin)
      const stolen = await refused(api.post(`/admin/marketplace/vendors/${b.id}/products`, { product_ids: [lamp.id] }, admin))
      expect(stolen.data.message).toMatch(/another vendor/)

      // Catalog isolation.
      expect((await api.get("/vendors/products", a.headers)).data.products.map((p: { id: string }) => p.id)).toEqual([lamp.id])
      expect((await api.get(`/vendors/products/${lamp.id}`, a.headers)).data.product.id).toBe(lamp.id)
      expect((await refused(api.get(`/vendors/products/${rug.id}`, a.headers))).status).toBe(404)
      expect((await refused(api.get(`/vendors/products/${house.id}`, a.headers))).status).toBe(404)

      // Actor isolation: a vendor token is not staff, and staff or a stranger are not a vendor.
      expect((await refused(api.get("/admin/orders", a.headers))).status).toBe(401)
      expect((await refused(api.get("/admin/products", a.headers))).status).toBe(401)
      expect((await refused(api.get("/vendors/me", admin))).status).toBe(401)
      expect((await refused(api.get("/vendors/me", store))).status).toBe(401)
      expect((await api.get("/vendors/me", a.headers)).data.vendor).toMatchObject({ id: a.id, commission_rate_bps: 1500 })

      const order = await placeOrder([
        { variant_id: lamp.variantId, quantity: 2 },
        { variant_id: rug.variantId, quantity: 3 },
        { variant_id: house.variantId, quantity: 1 },
      ])
      const lampLine = order.items.find((i) => i.product_id === lamp.id)!
      const rugLine = order.items.find((i) => i.product_id === rug.id)!
      const houseLine = order.items.find((i) => i.product_id === house.id)!
      const entries = async () => (await api.get(`/admin/marketplace/orders/${order.id}/commissions`, admin)).data.entries as { kind: string }[]
      await until(container, async () => (await entries()).length >= 2)

      // Accrual on order.placed: 15% of 400.00 and 10% of 299.97 (29.997 rounds to 30.00); the house line has no vendor.
      let ledger = (await api.get(`/admin/marketplace/orders/${order.id}/commissions`, admin)).data
      expect(ledger.entries).toHaveLength(2)
      expect(ledger.entries).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ vendor_id: a.id, line_item_id: lampLine.id, kind: "accrual", quantity: 2, gross_amount: 400, rate_bps: 1500, commission_amount: 60 }),
          expect.objectContaining({ vendor_id: b.id, line_item_id: rugLine.id, kind: "accrual", quantity: 3, gross_amount: 299.97, rate_bps: 1000, commission_amount: 30 }),
        ]),
      )
      expect(ledger.reconciliation).toMatchObject({ balanced: true, discrepancies: [] })
      expect(await accrueOrder(container, order.id)).toEqual([])

      // Order isolation: each vendor sees its own lines only.
      const aOrders = (await api.get("/vendors/orders", a.headers)).data.orders
      expect(aOrders).toHaveLength(1)
      expect(aOrders[0].items.map((i: { id: string }) => i.id)).toEqual([lampLine.id])
      expect(aOrders[0].earnings).toEqual({ gross: 400, commission: 60, vendor_net: 340 })
      expect(aOrders[0]).not.toHaveProperty("email")
      const bOrder = (await api.get(`/vendors/orders/${order.id}`, b.headers)).data.order
      expect(bOrder.items.map((i: { id: string }) => i.id)).toEqual([rugLine.id])
      expect(JSON.stringify(bOrder)).not.toContain(lampLine.id)
      expect(JSON.stringify(bOrder)).not.toContain(houseLine.id)

      const c = await vendor("idle", 500, "ops@idle.test")
      expect((await api.get("/vendors/orders", c.headers)).data.orders).toEqual([])
      expect((await refused(api.get(`/vendors/orders/${order.id}`, c.headers))).status).toBe(404)
      expect((await api.get("/vendors/commissions", c.headers)).data.entries).toEqual([])
      expect((await api.get("/vendors/commissions", a.headers)).data.entries.map((e: { line_item_id: string }) => e.line_item_id)).toEqual([lampLine.id])

      // Split fulfillment: a vendor cannot ship another vendor's line, and ships its own on its own.
      const crossShip = await refused(api.post(`/vendors/orders/${order.id}/fulfillments`, { items: [{ id: lampLine.id, quantity: 2 }] }, b.headers))
      expect(crossShip.status).toBe(404)
      expect((await refused(api.post(`/vendors/orders/${order.id}/fulfillments`, { items: [{ id: houseLine.id, quantity: 1 }] }, a.headers))).status).toBe(404)
      const shipped = (await api.post(`/vendors/orders/${order.id}/fulfillments`, { items: [{ id: lampLine.id, quantity: 2 }] }, a.headers)).data
      expect(shipped.order.items).toEqual([expect.objectContaining({ id: lampLine.id, fulfilled_quantity: 2 })])
      expect((await api.get(`/vendors/orders/${order.id}`, b.headers)).data.order.items).toEqual([expect.objectContaining({ id: rugLine.id, fulfilled_quantity: 0 })])
      await api.post(`/vendors/orders/${order.id}/fulfillments`, { items: [{ id: rugLine.id, quantity: 3 }] }, b.headers)

      // One of three rugs comes back: a third of B's accrual is reversed once.
      const { return: ret } = (await api.post("/admin/returns", { order_id: order.id, location_id: seeded.stockLocationId }, admin)).data
      await api.post(`/admin/returns/${ret.id}/request-items`, { items: [{ id: rugLine.id, quantity: 1 }] }, admin)
      await api.post(`/admin/returns/${ret.id}/shipping-method`, { shipping_option_id: seeded.returnOptionId }, admin)
      await api.post(`/admin/returns/${ret.id}/request`, {}, admin)
      await api.post(`/admin/returns/${ret.id}/receive`, {}, admin)
      await api.post(`/admin/returns/${ret.id}/receive-items`, { items: [{ id: rugLine.id, quantity: 1 }] }, admin)
      await api.post(`/admin/returns/${ret.id}/receive/confirm`, {}, admin)
      await until(container, async () => (await entries()).some((e) => e.kind === "reversal"))
      expect(await reverseReturn(container, ret.id)).toEqual([])

      ledger = (await api.get(`/admin/marketplace/orders/${order.id}/commissions`, admin)).data
      expect(ledger.entries.filter((e: { kind: string }) => e.kind === "reversal")).toEqual([
        expect.objectContaining({ vendor_id: b.id, line_item_id: rugLine.id, reference: ret.id, quantity: 1, gross_amount: -99.99, commission_amount: -10 }),
      ])
      expect(ledger.reconciliation.balanced).toBe(true)
      expect(ledger.reconciliation.vendors).toEqual(
        expect.arrayContaining([
          { vendor_id: a.id, gross: 400, commission: 60, vendor_net: 340 },
          { vendor_id: b.id, gross: 199.98, commission: 20, vendor_net: 179.98 },
        ]),
      )

      // A ledger that no longer follows from its rate is reported, not hidden.
      const accrualA = ledger.entries.find((e: { vendor_id: string; kind: string }) => e.vendor_id === a.id && e.kind === "accrual")
      await marketplace(container).updateCommissionEntries({ id: accrualA.id, commission_amount: 59 })
      const tampered = (await api.get(`/admin/marketplace/orders/${order.id}/commissions`, admin)).data.reconciliation
      expect(tampered.balanced).toBe(false)
      expect(tampered.discrepancies).toEqual([expect.stringMatching(/does not follow from its rate/)])
    })

    it("signs a vendor person in with emailpass only after they redeem their staff invite", async () => {
      const created = (await api.post("/admin/marketplace/vendors", { handle: "lumen", name: "Lumen", commission_rate_bps: 1500 }, admin)).data.vendor
      const added = (await api.post(`/admin/marketplace/vendors/${created.id}/admins`, { email: "Ops@Lumen.test" }, admin)).data
      expect(added.vendor_admin).toEqual({ id: expect.any(String), vendor_id: created.id, email: "ops@lumen.test", signed_up: false })
      expect(added.invite_token).toMatch(/^[A-Za-z0-9_-]{43}$/)
      expect(JSON.stringify(added)).not.toContain("hash")

      const register = async (email: string) =>
        (await api.post("/auth/vendor/emailpass/register", { email, password: "correct horse battery" })).data.token as string
      const signIn = (email: string) => api.post("/auth/vendor/emailpass", { email, password: "correct horse battery" })
      const bearer = (token: string) => ({ headers: { authorization: `Bearer ${token}` } }) as Headers

      // Registering grants nothing: the token is not a vendor's.
      const registration = await register("ops@lumen.test")
      expect((await refused(api.get("/vendors/me", bearer(registration)))).status).toBe(401)
      const unlinked = (await signIn("ops@lumen.test")).data.token as string
      expect((await refused(api.get("/vendors/me", bearer(unlinked)))).status).toBe(401)

      // A wrong invite, or the right invite from someone else's sign-up, is refused alike.
      const wrong = await refused(api.post("/vendor-invites/accept", { invite_token: "x".repeat(43) }, bearer(registration)))
      expect(wrong.status).toBe(400)
      expect(wrong.data.message).toMatch(/not valid/)
      const intruder = await register("intruder@elsewhere.test")
      expect((await refused(api.post("/vendor-invites/accept", { invite_token: added.invite_token }, bearer(intruder)))).data.message).toMatch(/not valid/)
      expect((await refused(api.post("/vendor-invites/accept", { invite_token: added.invite_token }))).status).toBe(401)
      expect((await refused(api.post("/vendor-invites/accept", { invite_token: added.invite_token }, admin))).status).toBe(401)

      const redeemed = (await api.post("/vendor-invites/accept", { invite_token: added.invite_token }, bearer(registration))).data.vendor_admin
      expect(redeemed).toEqual({ ...added.vendor_admin, signed_up: true })
      // The invite works once.
      expect((await refused(api.post("/vendor-invites/accept", { invite_token: added.invite_token }, bearer(registration)))).data.message).toMatch(/not valid/)

      const vendorToken = (await signIn("ops@lumen.test")).data.token as string
      expect((await api.get("/vendors/me", bearer(vendorToken))).data.vendor).toMatchObject({ id: created.id, handle: "lumen" })
      expect((await refused(api.get("/admin/orders", bearer(vendorToken)))).status).toBe(401)

      // An expired invite is refused.
      const late = (await api.post(`/admin/marketplace/vendors/${created.id}/admins`, { email: "late@lumen.test" }, admin)).data
      await marketplace(container).updateVendorAdmins({ id: late.vendor_admin.id, invite_expires_at: new Date(Date.now() - 1000) })
      const lateToken = await register("late@lumen.test")
      expect((await refused(api.post("/vendor-invites/accept", { invite_token: late.invite_token }, bearer(lateToken)))).data.message).toMatch(/not valid/)
    })

    it("reverses the commission still accrued when an order is canceled, once", async () => {
      const lamp = await product("atelier-lamp", 200)
      const a = await vendor("lumen", 1500, "ops@lumen.test")
      await api.post(`/admin/marketplace/vendors/${a.id}/products`, { product_ids: [lamp.id] }, admin)
      const order = await placeOrder([{ variant_id: lamp.variantId, quantity: 2 }])
      const ledger = async () => (await api.get(`/admin/marketplace/orders/${order.id}/commissions`, admin)).data
      await until(container, async () => (await ledger()).entries.length >= 1)

      await api.post(`/admin/orders/${order.id}/cancel`, {}, admin)
      await until(container, async () => (await ledger()).entries.some((e: { kind: string }) => e.kind === "reversal"))
      expect(await reverseCanceledOrder(container, order.id)).toEqual([])

      const after = await ledger()
      expect(after.entries.filter((e: { kind: string }) => e.kind === "reversal")).toEqual([
        expect.objectContaining({ vendor_id: a.id, reference: "canceled", quantity: 2, gross_amount: -400, commission_amount: -60 }),
      ])
      expect(after.reconciliation).toMatchObject({ balanced: true, discrepancies: [], vendors: [{ vendor_id: a.id, gross: 0, commission: 0, vendor_net: 0 }] })
    })

    it("ignores a delayed placement accrual after cancellation was already handled", async () => {
      const lamp = await product("atelier-lamp", 200)
      const a = await vendor("lumen", 1500, "ops@lumen.test")
      // Keep the original placement from creating any ledger entries. Link
      // the vendor only after canceling, then invoke the delayed subscriber.
      const order = await placeOrder([{ variant_id: lamp.variantId, quantity: 2 }])
      await api.post(`/admin/orders/${order.id}/cancel`, {}, admin)
      expect(await reverseCanceledOrder(container, order.id)).toEqual([])
      await api.post(`/admin/marketplace/vendors/${a.id}/products`, { product_ids: [lamp.id] }, admin)
      expect(await accrueOrder(container, order.id)).toEqual([])
      const { entries, reconciliation } = (await api.get(`/admin/marketplace/orders/${order.id}/commissions`, admin)).data
      expect(entries).toEqual([])
      expect(reconciliation).toMatchObject({ balanced: true, discrepancies: [], vendors: [] })
    })

    it("refuses a suspended vendor and an unknown vendor person", async () => {
      const a = await vendor("lumen", 1500, "ops@lumen.test")
      await marketplace(container).updateVendors({ id: a.id, status: "suspended" })
      expect((await refused(api.get("/vendors/orders", a.headers))).status).toBe(400)
      const { jwtSecret } = container.resolve("configModule").projectConfig.http
      const ghost = generateJwtToken({ actor_id: "vadm_ghost", actor_type: "vendor", auth_identity_id: "", app_metadata: {} }, { secret: jwtSecret as string, expiresIn: "1h" })
      expect((await refused(api.get("/vendors/me", { headers: { authorization: `Bearer ${ghost}` } }))).status).toBe(401)
      expect((await refused(api.post("/admin/marketplace/vendors", { handle: "Bad Handle", name: "x", commission_rate_bps: 100 }, admin))).status).toBe(400)
      expect((await refused(api.post("/admin/marketplace/vendors", { handle: "ok", name: "x", commission_rate_bps: 10_001 }, admin))).status).toBe(400)
    })
  },
})
