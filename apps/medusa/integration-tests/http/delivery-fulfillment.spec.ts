// Local delivery by the store's own drivers, end to end on a real Medusa and
// Postgres: the option is offered only inside a delivery zone, placing the
// order opens one dispatch with its Medusa fulfillment, staff assign a driver
// within the driver's limit, record collection and proof of delivery, steps
// sent twice or out of order change nothing, Medusa's fulfillment and the
// customer notification outbox follow each step, and a delivery cancels only
// before collection.
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"

import { trackingView } from "../../src/delivery/views"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { dispatchDeliveryWorkflow } from "../../src/workflows/dispatch-delivery"
import { address, adminSession, eventQueueDrained, refused, type Api, type Headers } from "../helpers"

jest.setTimeout(600 * 1000)

const OWN = "own-driver_own-driver"

const DELIVERY_ENV = { DELIVERY_OWN_DRIVER_ENABLED: "true", BUSINESS_NOTIFICATION_CAPTURE_ENABLED: "true" }
// medusa-config.ts reads the providers when the runner loads it, which is
// before it applies its `env` option, so they are set here. Jest gives each
// test file its own process.env, so no other suite sees them.
Object.assign(process.env, DELIVERY_ENV)

type Raw = { raw(sql: string, bindings?: unknown[]): Promise<{ rows: { event: string; occurrence_id: string }[] }> }

medusaIntegrationTestRunner({
  env: DELIVERY_ENV,
  testSuite: ({ api: rawApi, getContainer }) => {
    const api: Api = rawApi
    let seeded: SeedResult
    let admin: Headers
    let store: Headers
    let ownDriverOptionId: string
    let variantId: string

    const dispatchesFor = async (orderId: string) => (await api.get(`/admin/delivery-dispatches?order_id=${orderId}`, admin)).data.dispatches
    /**
     * The order's dispatch once the order.placed subscriber has finished with
     * it: the subscriber runs after the checkout response, and the row is
     * written before the fulfillment is attached.
     */
    const dispatchOf = async (orderId: string) => {
      for (let i = 0; i < 240; i++) {
        const [dispatch] = await dispatchesFor(orderId)
        if (dispatch && (dispatch.fulfillment_id || dispatch.last_error)) return dispatch
        await new Promise((r) => setTimeout(r, 250))
      }
      return undefined
    }
    const fulfillmentOf = async (orderId: string) => (await api.get(`/admin/orders/${orderId}?fields=*fulfillments`, admin)).data.order.fulfillments[0]
    const notifications = async (orderId: string) =>
      (await getContainer().resolve<Raw>("__pg_connection__").raw("select event, occurrence_id from medusa_infra.business_notification where subject_id = ? order by event", [orderId])).rows

    /** A guest cart for one lamp, addressed to the given ZIP code. */
    const cartAt = async (postalCode: string) => {
      const cart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@atelier.test" }, store)).data.cart
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, store)
      return (await api.post(`/store/carts/${cart.id}`, { shipping_address: { ...address(postalCode), phone: "+12125550101" } }, store)).data.cart
    }

    /** A paid guest order for one lamp with the given shipping option. */
    const placeOrder = async (optionId: string) => {
      const cart = await cartAt("10001")
      await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: optionId }, store)
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
      const completed = (await api.post(`/store/carts/${cart.id}/complete`, {}, store)).data
      expect(completed.type).toBe("order")
      await eventQueueDrained(getContainer())
      return completed.order
    }

    const addDriver = async (name: string, max?: number) => (await api.post("/admin/delivery-drivers", { name, ...(max ? { max_open_jobs: max } : {}) }, admin)).data.driver

    beforeEach(async () => {
      const container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }

      // Provider setup a merchant does once: the warehouse is linked to the own-driver provider.
      await api.post(`/admin/stock-locations/${seeded.stockLocationId}/fulfillment-providers`, { add: [OWN] }, admin)
      const fulfillment = container.resolve(Modules.FULFILLMENT)
      const parcel = await fulfillment.retrieveShippingOption(seeded.shippingOptionId)
      ownDriverOptionId = (
        await api.post(
          "/admin/shipping-options",
          {
            name: "Local delivery",
            service_zone_id: parcel.service_zone_id,
            shipping_profile_id: parcel.shipping_profile_id,
            provider_id: OWN,
            price_type: "flat",
            type: { label: "Local delivery", description: "Our own driver.", code: "local" },
            data: { id: "own-driver-local" },
            prices: [{ currency_code: "usd", amount: 15 }],
            rules: [
              { attribute: "enabled_in_store", value: "true", operator: "eq" },
              { attribute: "is_return", value: "false", operator: "eq" },
            ],
          },
          admin,
        )
      ).data.shipping_option.id

      const [profile] = await fulfillment.listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Arc table lamp",
            handle: "arc-table-lamp",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Finish", values: ["Brass"] }],
            variants: [{ title: "Brass", sku: "ARC-BRASS", manage_inventory: true, options: { Finish: "Brass" }, prices: [{ currency_code: "usd", amount: 180 }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      variantId = product.variants[0].id
      const variant = (await api.get(`/admin/products/${product.id}/variants/${variantId}?fields=*inventory_items`, admin)).data.variant
      await api.post(`/admin/inventory-items/${variant.inventory_items[0].inventory_item_id}/location-levels`, { location_id: seeded.stockLocationId, stocked_quantity: 20 }, admin)
    })

    it("reports provider setup and leaves parcel orders alone", async () => {
      expect((await api.get("/admin/delivery-providers", admin)).data.providers).toEqual([
        { provider: "manual", enabled: true, missing: [] },
        { provider: "own-driver", enabled: true, missing: [] },
      ])
      const order = await placeOrder(seeded.shippingOptionId)
      const { result } = await dispatchDeliveryWorkflow(getContainer()).run({ input: { order_id: order.id } })
      expect(result).toEqual([])
      expect(await dispatchesFor(order.id)).toEqual([])
    })

    it("offers local delivery only where a delivery zone covers the address", async () => {
      const outside = await cartAt("94105")
      const refusal = await refused(api.post(`/store/carts/${outside.id}/shipping-methods`, { option_id: ownDriverOptionId }, store))
      expect(refusal.status).toBe(400)
      expect(refusal.data.message).toContain("Local delivery isn't available at this address")
      const inside = await cartAt("10001")
      const cart = (await api.post(`/store/carts/${inside.id}/shipping-methods`, { option_id: ownDriverOptionId }, store)).data.cart
      expect(cart.shipping_methods.map((m: { shipping_option_id: string }) => m.shipping_option_id)).toEqual([ownDriverOptionId])
    })

    it("opens one dispatch per order, assigns within the driver's limit, and records collection and proof", async () => {
      const order = await placeOrder(ownDriverOptionId)
      let dispatch = await dispatchOf(order.id)
      expect(dispatch).toMatchObject({ provider: "own-driver", state: "awaiting_assignment", time_zone: "America/New_York", needs_attention: false })
      expect(dispatch.fulfillment_id).toBeTruthy()

      // A replayed order.placed opens nothing new.
      await dispatchDeliveryWorkflow(getContainer()).run({ input: { order_id: order.id } })
      expect(await dispatchesFor(order.id)).toHaveLength(1)

      expect((await refused(api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "picked_up" }, admin))).status).toBe(400)

      // A driver at their limit is refused; another driver takes it.
      const busy = await addDriver("Robin", 1)
      const other = await placeOrder(ownDriverOptionId)
      const otherDispatch = await dispatchOf(other.id)
      await api.post(`/admin/delivery-dispatches/${otherDispatch.id}/assign`, { driver_id: busy.id }, admin)
      const full = await refused(api.post(`/admin/delivery-dispatches/${dispatch.id}/assign`, { driver_id: busy.id }, admin))
      expect(full.status).toBe(400)
      expect(full.data.message).toContain("Robin already has 1 deliveries")
      const sam = await addDriver("Sam")
      dispatch = (await api.post(`/admin/delivery-dispatches/${dispatch.id}/assign`, { driver_id: sam.id }, admin)).data.dispatch
      expect(dispatch).toMatchObject({ state: "assigned", driver_id: sam.id })
      const drivers = (await api.get("/admin/delivery-drivers", admin)).data.drivers
      expect(drivers.map((d: { name: string; open_jobs: number }) => [d.name, d.open_jobs])).toEqual([
        ["Robin", 1],
        ["Sam", 1],
      ])

      expect((await api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "picked_up" }, admin)).data.outcome).toBe("applied")
      await eventQueueDrained(getContainer())
      expect((await fulfillmentOf(order.id)).shipped_at).toBeTruthy()
      // Collected: too late to cancel or reassign.
      expect((await refused(api.post(`/admin/delivery-dispatches/${dispatch.id}/cancel`, {}, admin))).data.message).toContain("can no longer be cancelled")
      expect((await refused(api.post(`/admin/delivery-dispatches/${dispatch.id}/assign`, { driver_id: busy.id }, admin))).status).toBe(400)

      expect((await refused(api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "delivered" }, admin))).status).toBe(400)
      // A wall-clock time with no zone is ambiguous and refused.
      const noZone = await refused(
        api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "delivered", proof: { recipient_name: "A. Guest", delivered_at: "2026-12-04T10:00:00" } }, admin),
      )
      expect(noZone.status).toBe(400)
      // A time before the collection step would put the timeline out of order.
      const early = await refused(
        api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "delivered", proof: { recipient_name: "A. Guest", delivered_at: "2020-01-01T00:00:00+00:00" } }, admin),
      )
      expect(early.data.message).toContain("before the driver's last recorded step")
      // No time given: the server records now.
      const done = (await api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "delivered", proof: { recipient_name: "A. Guest" } }, admin)).data
      expect(done.outcome).toBe("applied")
      expect(done.dispatch).toMatchObject({ state: "delivered", proof: { recipient_name: "A. Guest" } })
      const deliveredAt = done.dispatch.proof.delivered_at
      const withOffset = new Date(deliveredAt).toISOString().replace("Z", "+00:00")

      // Pressed twice: the first proof stands. Collected after delivered: recorded, not applied.
      const again = (await api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "delivered", proof: { recipient_name: "Someone else", delivered_at: withOffset } }, admin)).data
      expect(again.outcome).toBe("duplicate")
      expect(again.dispatch.proof.recipient_name).toBe("A. Guest")
      await eventQueueDrained(getContainer())

      const fulfillment = await fulfillmentOf(order.id)
      expect(fulfillment.delivered_at).toBeTruthy()
      const detail = (await api.get(`/admin/delivery-dispatches/${dispatch.id}`, admin)).data.dispatch
      expect(detail.timeline.map((e: { status: string; applied: boolean }) => [e.status, e.applied])).toEqual([
        ["assigned", true],
        ["picked_up", true],
        ["delivered", true],
      ])

      // The outbox got one "out for delivery" and one "delivered" for this fulfillment.
      const sent = (await notifications(order.id)).filter((n) => n.event !== "order_accepted")
      expect(sent).toEqual([
        { event: "delivered", occurrence_id: fulfillment.id },
        { event: "out_for_delivery", occurrence_id: fulfillment.id },
      ])

      const tracking = await trackingView(getContainer(), order.id)
      expect(tracking).toEqual([
        {
          id: dispatch.id,
          method: "Local delivery",
          status: "Delivered",
          timeline: [
            { status: "Driver assigned", at: expect.any(String) },
            { status: "On the way to you", at: expect.any(String) },
            { status: "Delivered", at: deliveredAt },
          ],
        },
      ])
      // Tracking is for the customer who placed the order; a guest call has no customer.
      expect((await refused(api.get(`/store/orders/${order.id}/delivery-tracking`, store))).status).toBe(401)
    })

    it("cancels before collection and keeps a late step from reopening it", async () => {
      const order = await placeOrder(ownDriverOptionId)
      const dispatch = await dispatchOf(order.id)
      const sam = await addDriver("Sam")
      await api.post(`/admin/delivery-dispatches/${dispatch.id}/assign`, { driver_id: sam.id }, admin)
      const cancelled = (await api.post(`/admin/delivery-dispatches/${dispatch.id}/cancel`, {}, admin)).data.dispatch
      expect(cancelled).toMatchObject({ state: "cancelled", cancel: { cancellable: false } })
      expect((await fulfillmentOf(order.id)).canceled_at).toBeTruthy()
      expect((await api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "picked_up" }, admin)).data.outcome).toBe("stale")
      expect((await api.get("/admin/delivery-drivers", admin)).data.drivers[0].open_jobs).toBe(0)
    })
  },
})
