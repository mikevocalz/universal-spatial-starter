// CRM order history (PR #125) against a real Medusa: two customers each place
// a test order through the Store API (system payment provider, no Stripe),
// one returns an item, and the exact Admin API reads Payload's CRM makes
// (packages/payload/src/crm/medusa-history.ts, `ordersPath` and
// `returnsPath`, pinned by packages/payload/src/crm/crm.test.ts) return each
// customer's own order and return, and nothing of the other's. The reads are
// authenticated the way Payload authenticates them: a Medusa secret API key
// sent as `Basic <key>` (inbox/medusa-admin.ts).
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { address, adminSession, type Api, type Headers } from "../helpers"

jest.setTimeout(180 * 1000)

// Kept equal to ORDER_FIELDS and RETURN_FIELDS in packages/payload/src/crm/medusa-history.ts.
const ORDER_FIELDS = "id,display_id,status,created_at,currency_code,total,payment_status,fulfillment_status,customer_id"
const RETURN_FIELDS = "id,order_id,display_id,status,created_at,received_at,refund_amount"

/** The same query strings `ordersPath` and `returnsPath` build. */
function ordersPath(customerId: string): string {
  const query = new URLSearchParams({ customer_id: customerId, limit: "20", offset: "0", order: "-created_at", fields: ORDER_FIELDS })
  return `/admin/orders?${query.toString()}`
}
function returnsPath(orderIds: string[]): string {
  const query = new URLSearchParams()
  for (const id of orderIds) query.append("order_id[]", id)
  query.set("limit", "50")
  query.set("order", "-created_at")
  query.set("fields", RETURN_FIELDS)
  return `/admin/returns?${query.toString()}`
}

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api: Api = rawApi
    let container: MedusaContainer
    let seeded: SeedResult
    let admin: Headers
    let store: Headers
    let payloadKey: Headers
    let variant: string

    beforeEach(async () => {
      container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
      // The secret key Payload's server holds as MEDUSA_ADMIN_API_KEY.
      const key = (await api.post("/admin/api-keys", { title: "Payload CRM (test)", type: "secret" }, admin)).data.api_key
      payloadKey = { headers: { authorization: `Basic ${key.token}` } }

      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Oslo lounge chair",
            handle: "oslo-lounge-chair",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Material", values: ["Oiled oak"] }],
            variants: [{ title: "Oiled oak", sku: "OSLO-OAK", manage_inventory: false, options: { Material: "Oiled oak" }, prices: [{ currency_code: "usd", amount: 1250 }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      variant = product.variants[0].id
    })

    /** A test order placed through the Store API by `email`, paid with Medusa's system provider. */
    async function placeOrder(email: string) {
      let cart = (await api.post("/store/carts", { region_id: seeded.regionId, email }, store)).data.cart
      cart = (await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variant, quantity: 1 }, store)).data.cart
      await api.post(`/store/carts/${cart.id}`, { shipping_address: address("10001") }, store)
      await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: seeded.shippingOptionId }, store)
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
      const done = (await api.post(`/store/carts/${cart.id}/complete`, {}, store)).data
      expect(done.type).toBe("order")
      // The Store answer leaves the customer out; the Admin API names who Medusa recorded it for.
      const order = (await api.get(`/admin/orders/${done.order.id}?fields=id,customer_id,*items`, admin)).data.order
      return order as { id: string; customer_id: string; items: { id: string }[] }
    }

    it("returns each customer's own orders and returns to the CRM's Admin API reads, and none of another's", async () => {
      const ada = await placeOrder("ada.crm@atelier.test")
      const bo = await placeOrder("bo.crm@atelier.test")
      expect(ada.customer_id).toMatch(/^cus_/)
      expect(bo.customer_id).toMatch(/^cus_/)
      expect(ada.customer_id).not.toBe(bo.customer_id)

      // Ada returns her chair.
      await api.post(`/admin/orders/${ada.id}/fulfillments`, { location_id: seeded.stockLocationId, items: [{ id: ada.items[0]!.id, quantity: 1 }] }, admin)
      const { return: ret } = (await api.post("/admin/returns", { order_id: ada.id, location_id: seeded.stockLocationId }, admin)).data
      await api.post(`/admin/returns/${ret.id}/request-items`, { items: [{ id: ada.items[0]!.id, quantity: 1 }] }, admin)
      await api.post(`/admin/returns/${ret.id}/shipping-method`, { shipping_option_id: seeded.returnOptionId }, admin)
      await api.post(`/admin/returns/${ret.id}/request`, {}, admin)

      const adaOrders = (await api.get(ordersPath(ada.customer_id), payloadKey)).data
      expect(adaOrders.orders.map((o: { id: string }) => o.id)).toEqual([ada.id])
      const [order] = adaOrders.orders
      expect(order).toMatchObject({ id: ada.id, customer_id: ada.customer_id, currency_code: "usd", status: "pending" })
      expect(typeof order.display_id).toBe("number")
      expect(typeof order.total).toBe("number")
      expect(typeof order.payment_status).toBe("string")
      expect(typeof order.fulfillment_status).toBe("string")
      expect(adaOrders.count).toBe(1)

      const boOrders = (await api.get(ordersPath(bo.customer_id), payloadKey)).data
      expect(boOrders.orders.map((o: { id: string }) => o.id)).toEqual([bo.id])

      // The staff Orders list uses an exclusive cutoff so new orders don't shift its next page.
      const ordersBeforeBo = new URLSearchParams({ limit: "21", offset: "0", order: "-created_at", fields: "id,created_at" })
      ordersBeforeBo.set("created_at[$lt]", boOrders.orders[0].created_at)
      const { orders: earlierOrders } = (await api.get(`/admin/orders?${ordersBeforeBo}`, payloadKey)).data
      const earlierIds = earlierOrders.map((o: { id: string }) => o.id)
      expect(earlierIds).toContain(ada.id)
      expect(earlierIds).not.toContain(bo.id)

      const adaReturns = (await api.get(returnsPath([ada.id]), payloadKey)).data.returns
      expect(adaReturns.map((r: { id: string; order_id: string }) => [r.id, r.order_id])).toEqual([[ret.id, ada.id]])
      expect(adaReturns[0].status).toBe("requested")
      expect((await api.get(returnsPath([bo.id]), payloadKey)).data.returns).toEqual([])
    })

    it("answers the CRM's reads only with the secret key", async () => {
      const ada = await placeOrder("ada.key@atelier.test")
      const status = (request: Promise<unknown>) =>
        request.then(
          () => 200,
          (error: { response?: { status: number } }) => error.response?.status ?? 0,
        )
      expect(await status(api.get(ordersPath(ada.customer_id)))).toBe(401)
      expect(await status(api.get(ordersPath(ada.customer_id), store))).toBe(401)
      expect(await status(api.get(ordersPath(ada.customer_id), { headers: { authorization: "Basic sk_not_a_real_key" } }))).toBe(401)
    })
  },
})
