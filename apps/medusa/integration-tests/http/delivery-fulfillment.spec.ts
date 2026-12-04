// Courier and own-driver delivery end to end on a real Medusa and Postgres
// (PR #129): checkout prices the courier from a signed quote, the order is
// dispatched once, signed webhooks arriving late or twice are reconciled,
// cancelling discloses the courier fee, an ambiguous dispatch is recovered
// with the same idempotency key and never handed to another provider, and an
// own driver is assigned and records proof of delivery.
//
// Uber Direct is a local test double (fakeUber below) that follows the
// documented API shapes (src/modules/delivery-providers/uber-direct.ts). No
// request leaves this machine. The live Uber sandbox is NOT VERIFIED here:
// it needs Uber Direct test credentials, which are an owner action.
import { createHmac } from "node:crypto"
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http"

import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"

import { trackingView } from "../../src/delivery/views"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { QUOTES_PER_CART } from "../../src/delivery/quote"
import { dispatchDeliveryWorkflow } from "../../src/workflows/dispatch-delivery"
import { adminSession, eventQueueDrained, refused, type Api, type Headers } from "../helpers"

jest.setTimeout(180 * 1000)

const PORT = 47_100 + Number(process.env.JEST_WORKER_ID ?? 1)
const SIGNING_KEY = "integration-signing-key"
const UBER = "uber-direct_uber-direct"
const OWN = "own-driver_own-driver"

type FakeDelivery = { id: string; status: string; fee: number; currency: string; tracking_url: string; live_mode: false; courier: null | { name: string }; idempotency_key: string }

/** A stand-in for Uber Direct's Deliveries API, keyed like the real one by idempotency_key. */
const fakeUber = {
  server: undefined as Server | undefined,
  deliveries: new Map<string, FakeDelivery>(),
  byKey: new Map<string, string>(),
  creates: 0,
  cancels: 0,
  quotes: 0,
  /** "drop" books the delivery and then cuts the connection before answering. */
  nextCreate: "ok" as "ok" | "drop",
  reset() {
    this.deliveries.clear()
    this.byKey.clear()
    this.creates = this.cancels = this.quotes = 0
    this.nextCreate = "ok"
  },
  setStatus(id: string, status: string, courier = true) {
    const d = this.deliveries.get(id)!
    d.status = status
    d.courier = courier ? { name: "Robo Courier" } : null
  },
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const text = Buffer.concat(chunks).toString("utf8")
  if (!text) return {}
  if (req.headers["content-type"]?.includes("x-www-form-urlencoded")) return Object.fromEntries(new URLSearchParams(text))
  return JSON.parse(text)
}

function json(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value))
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? "/", "http://fake")
  const input = await body(req)
  if (req.method === "POST" && url.pathname === "/oauth/v2/token") {
    if (input.grant_type !== "client_credentials" || input.scope !== "eats.deliveries") return json(res, 400, { error: "invalid_request" })
    return json(res, 200, { access_token: "fake-token", expires_in: 2_592_000 })
  }
  if (req.headers.authorization !== "Bearer fake-token") return json(res, 401, { code: "unauthorized" })
  const base = "/v1/customers/test-customer"
  if (req.method === "POST" && url.pathname === `${base}/delivery_quotes`) {
    fakeUber.quotes += 1
    return json(res, 200, { kind: "delivery_quote", id: `dqt_${fakeUber.quotes}`, fee: 1299, currency: "usd", expires: new Date(Date.now() + 15 * 60_000).toISOString(), duration: 35 })
  }
  if (req.method === "POST" && url.pathname === `${base}/deliveries`) {
    const key = String(input.idempotency_key)
    const robo = (input.test_specifications as { robo_courier_specification?: { mode?: string } } | undefined)?.robo_courier_specification?.mode
    if (robo !== "auto") return json(res, 400, { code: "invalid_params" })
    let delivery = fakeUber.deliveries.get(fakeUber.byKey.get(key) ?? "")
    if (!delivery) {
      fakeUber.creates += 1
      delivery = { id: `del_${fakeUber.creates}`, status: "pending", fee: 1299, currency: "usd", tracking_url: `https://track.example/del_${fakeUber.creates}`, live_mode: false, courier: null, idempotency_key: key }
      fakeUber.deliveries.set(delivery.id, delivery)
      fakeUber.byKey.set(key, delivery.id)
    }
    if (fakeUber.nextCreate === "drop") {
      fakeUber.nextCreate = "ok"
      req.socket.destroy()
      return
    }
    return json(res, 200, delivery)
  }
  const match = url.pathname.match(new RegExp(`^${base}/deliveries/([^/]+)(/cancel)?$`))
  const delivery = match ? fakeUber.deliveries.get(match[1]!) : undefined
  if (match && !delivery) return json(res, 404, { code: "delivery_not_found" })
  if (match && req.method === "GET" && !match[2]) return json(res, 200, delivery)
  if (match && req.method === "POST" && match[2]) {
    if (!["pending", "pickup"].includes(delivery!.status)) return json(res, 400, { code: "noncancelable_delivery" })
    fakeUber.cancels += 1
    delivery!.status = "canceled"
    return json(res, 200, delivery)
  }
  json(res, 404, { code: "not_found" })
}

beforeAll(async () => {
  fakeUber.server = createServer((req, res) => void handle(req, res).catch(() => res.destroy()))
  await new Promise<void>((resolve) => fakeUber.server!.listen(PORT, "127.0.0.1", resolve))
})
afterAll(async () => {
  await new Promise((resolve) => fakeUber.server?.close(resolve))
})

const signed = (event: Record<string, unknown>) => {
  const raw = JSON.stringify(event)
  return { raw, headers: { "content-type": "application/json", "x-uber-signature": createHmac("sha256", SIGNING_KEY).update(raw).digest("hex") } }
}

const DELIVERY_ENV = {
  UBER_DIRECT_CLIENT_ID: "test-client",
    UBER_DIRECT_CLIENT_SECRET: "test-secret",
    UBER_DIRECT_CUSTOMER_ID: "test-customer",
    UBER_DIRECT_WEBHOOK_SIGNING_KEY: SIGNING_KEY,
    UBER_DIRECT_MODE: "test",
    UBER_DIRECT_API_BASE_URL: `http://127.0.0.1:${PORT}`,
    UBER_DIRECT_TOKEN_URL: `http://127.0.0.1:${PORT}/oauth/v2/token`,
    DELIVERY_OWN_DRIVER_ENABLED: "true",
}
// medusa-config.ts reads the providers when the runner loads it, which is
// before it applies its `env` option, so they are set here. Jest gives each
// test file its own process.env, so no other suite sees them.
Object.assign(process.env, DELIVERY_ENV)

medusaIntegrationTestRunner({
  env: DELIVERY_ENV,
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api
    let seeded: SeedResult
    let admin: Headers
    let store: Headers
    let courierOptionId: string
    let ownDriverOptionId: string
    let variantId: string

    const webhook = async (event: Record<string, unknown>) => {
      const { raw, headers } = signed(event)
      return api.post("/hooks/delivery/uber-direct", raw, { headers, transformRequest: [(d: unknown) => d] })
    }

    const dispatchesFor = async (orderId: string) => (await api.get(`/admin/delivery-dispatches?order_id=${orderId}`, admin)).data.dispatches
    /**
     * The order's dispatch once the order.placed subscriber has finished with it:
     * the subscriber runs after the checkout response, and the row is written
     * before the provider is asked and before the fulfillment is attached.
     */
    const dispatchOf = async (orderId: string) => {
      for (let i = 0; i < 60; i++) {
        const [dispatch] = await dispatchesFor(orderId)
        const settled =
          dispatch &&
          !["pending", "dispatching"].includes(dispatch.state) &&
          (["ambiguous", "failed"].includes(dispatch.state) || dispatch.fulfillment_id)
        if (settled) return dispatch
        await new Promise((r) => setTimeout(r, 250))
      }
      return undefined
    }

    /** A paid guest order for one lamp with the given shipping option. */
    const placeOrder = async (optionId: string, courier: boolean) => {
      let cart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@atelier.test" }, store)).data.cart
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, store)
      cart = (
        await api.post(
          `/store/carts/${cart.id}`,
          {
            shipping_address: {
              first_name: "Ada",
              last_name: "Guest",
              address_1: "1 Main Street",
              city: "New York",
              province: "us-ny",
              postal_code: "10001",
              country_code: "us",
              phone: "+12125550101",
            },
          },
          store,
        )
      ).data.cart
      let data: Record<string, unknown> | undefined
      if (courier) {
        const quote = (await api.post(`/store/carts/${cart.id}/delivery-quote`, {}, store)).data.delivery_quote
        expect(quote).toMatchObject({ provider: "uber-direct", amount: 12.99, currency_code: "usd", eta_minutes: 35 })
        data = { quote_token: quote.quote_token }
      }
      cart = (await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: optionId, ...(data ? { data } : {}) }, store)).data.cart
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
      const completed = (await api.post(`/store/carts/${cart.id}/complete`, {}, store)).data
      expect(completed.type).toBe("order")
      await eventQueueDrained(getContainer())
      return { order: completed.order, cart }
    }

    beforeEach(async () => {
      fakeUber.reset()
      const container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }

      // Provider setup a merchant does once: the warehouse gets a full address
      // and phone, and is linked to the courier and own-driver providers.
      await api.post(
        `/admin/stock-locations/${seeded.stockLocationId}`,
        { address: { address_1: "10 Warehouse Way", city: "New York", province: "NY", postal_code: "10013", country_code: "us", phone: "+12125550100" } },
        admin,
      )
      await api.post(`/admin/stock-locations/${seeded.stockLocationId}/fulfillment-providers`, { add: [UBER, OWN] }, admin)

      const fulfillment = container.resolve(Modules.FULFILLMENT)
      const parcel = await fulfillment.retrieveShippingOption(seeded.shippingOptionId)
      const rules = [
        { attribute: "enabled_in_store", value: "true", operator: "eq" },
        { attribute: "is_return", value: "false", operator: "eq" },
      ]
      courierOptionId = (
        await api.post(
          "/admin/shipping-options",
          {
            name: "Courier",
            service_zone_id: parcel.service_zone_id,
            shipping_profile_id: parcel.shipping_profile_id,
            provider_id: UBER,
            price_type: "calculated",
            type: { label: "Courier", description: "Same-day courier.", code: "courier" },
            data: { id: "uber-direct-courier" },
            // Medusa's admin route requires the field; a calculated option takes no prices.
            prices: [],
            rules,
          },
          admin,
        )
      ).data.shipping_option.id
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
            rules,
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
            // Millimetres, as the catalog seed stores them.
            width: 220,
            length: 220,
            height: 480,
            options: [{ title: "Finish", values: ["Brass"] }],
            variants: [{ title: "Brass", sku: "ARC-BRASS", manage_inventory: true, options: { Finish: "Brass" }, prices: [{ currency_code: "usd", amount: 180 }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      variantId = product.variants[0].id
      const variant = (await api.get(`/admin/products/${product.id}/variants/${variantId}?fields=*inventory_items`, admin)).data.variant
      await api.post(
        `/admin/inventory-items/${variant.inventory_items[0].inventory_item_id}/location-levels`,
        { location_id: seeded.stockLocationId, stocked_quantity: 20 },
        admin,
      )
    })

    it("reports provider setup without revealing values, and keeps manual delivery", async () => {
      const providers = (await api.get("/admin/delivery-providers", admin)).data.providers
      expect(providers).toEqual([
        { provider: "uber-direct", enabled: true, mode: "test", missing: [] },
        { provider: "own-driver", enabled: true, mode: "internal", missing: [] },
      ])
      expect(JSON.stringify(providers)).not.toContain("test-secret")
      const order = (await placeOrder(seeded.shippingOptionId, false)).order
      // Run the order.placed step here too, so the check does not race the subscriber.
      const { result } = await dispatchDeliveryWorkflow(getContainer()).run({ input: { order_id: order.id } })
      expect(result).toEqual([])
      expect(await dispatchesFor(order.id)).toEqual([])
      expect(fakeUber.creates).toBe(0)
    })

    it("prices from the signed quote, dispatches once, and reconciles late and repeated webhooks", async () => {
      const { order } = await placeOrder(courierOptionId, true)
      expect(order.shipping_total).toBe(12.99)

      let dispatch = await dispatchOf(order.id)
      expect(dispatch).toMatchObject({ provider: "uber-direct", state: "dispatched", provider_delivery_id: "del_1", quote_id: "dqt_1", fee: 12.99, needs_attention: false })
      expect(dispatch.fulfillment_id).toBeTruthy()
      expect(fakeUber.creates).toBe(1)

      // A replayed order.placed books nothing new.
      await dispatchDeliveryWorkflow(getContainer()).run({ input: { order_id: order.id } })
      expect(fakeUber.creates).toBe(1)
      expect(await dispatchesFor(order.id)).toHaveLength(1)

      // Unsigned or wrongly signed: refused before anything is read.
      const forged = await refused(
        api.post("/hooks/delivery/uber-direct", JSON.stringify({ kind: "event.delivery_status" }), {
          headers: { "content-type": "application/json", "x-uber-signature": "0".repeat(64) },
          transformRequest: [(d: unknown) => d],
        }),
      )
      expect(forged.status).toBe(401)

      const event = (id: string, status: string, created: string) => ({ kind: "event.delivery_status", id, delivery_id: "del_1", status, created, live_mode: false, data: {} })
      expect((await webhook(event("evt_2", "pickup", "2026-12-04T15:00:00Z"))).data.outcome).toBe("applied")
      expect((await webhook(event("evt_5", "delivered", "2026-12-04T15:40:00Z"))).data.outcome).toBe("applied")
      // Arrives after "delivered" but happened before it: recorded, not applied.
      expect((await webhook(event("evt_3", "pickup_complete", "2026-12-04T15:10:00Z"))).data.outcome).toBe("stale")
      // Uber retried the delivered event.
      expect((await webhook(event("evt_5", "delivered", "2026-12-04T15:40:00Z"))).data.outcome).toBe("duplicate")
      await eventQueueDrained(getContainer())

      dispatch = (await api.get(`/admin/delivery-dispatches/${dispatch.id}`, admin)).data.dispatch
      expect(dispatch.state).toBe("delivered")
      expect(dispatch.timeline.map((e: { status: string; applied: boolean }) => [e.status, e.applied])).toEqual([
        ["pickup", true],
        ["pickup_complete", false],
        ["delivered", true],
      ])
      const fulfillment = (await api.get(`/admin/orders/${order.id}?fields=*fulfillments`, admin)).data.order.fulfillments[0]
      expect(fulfillment.shipped_at).toBeTruthy()
      expect(fulfillment.delivered_at).toBeTruthy()

      const tracking = await trackingView(getContainer(), order.id)
      expect(tracking).toEqual([
        {
          id: dispatch.id,
          method: "Courier",
          status: "Delivered",
          tracking_url: "https://track.example/del_1",
          timeline: [
            { status: "Courier on the way to the store", at: "2026-12-04T15:00:00.000Z" },
            { status: "Delivered", at: "2026-12-04T15:40:00.000Z" },
          ],
        },
      ])
    })

    it("refuses a forged price and an order whose quote is for another bag", async () => {
      let cart = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, store)
      cart = (
        await api.post(
          `/store/carts/${cart.id}`,
          { shipping_address: { first_name: "Ada", last_name: "Guest", address_1: "1 Main Street", city: "New York", province: "us-ny", postal_code: "10001", country_code: "us", phone: "+12125550101" } },
          store,
        )
      ).data.cart
      const quote = (await api.post(`/store/carts/${cart.id}/delivery-quote`, {}, store)).data.delivery_quote
      const [payload, mac] = quote.quote_token.split(".")
      const cheaper = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, "base64url").toString()), amountMinor: 1 })).toString("base64url")
      expect((await refused(api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: courierOptionId, data: { quote_token: `${cheaper}.${mac}` } }, store))).status).toBe(400)

      const other = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
      await api.post(`/store/carts/${other.id}/line-items`, { variant_id: variantId, quantity: 1 }, store)
      expect((await refused(api.post(`/store/carts/${other.id}/shipping-methods`, { option_id: courierOptionId, data: { quote_token: quote.quote_token } }, store))).status).toBe(400)

      // The route is public: one bag gets a bounded number of provider quotes.
      for (let i = 1; i < QUOTES_PER_CART; i++) await api.post(`/store/carts/${cart.id}/delivery-quote`, {}, store)
      const quotesSoFar = fakeUber.quotes
      const tooMany = await refused(api.post(`/store/carts/${cart.id}/delivery-quote`, {}, store))
      expect(tooMany.status).toBe(400)
      expect(tooMany.data.message).toContain("Too many courier quotes")
      expect(fakeUber.quotes).toBe(quotesSoFar)
    })

    it("discloses the courier fee before cancelling and cancels once confirmed", async () => {
      const { order } = await placeOrder(courierOptionId, true)
      let dispatch = await dispatchOf(order.id)
      // A courier is assigned and heading to the store.
      fakeUber.setStatus(dispatch.provider_delivery_id, "pickup")
      await webhook({ kind: "event.delivery_status", id: "evt_a", delivery_id: dispatch.provider_delivery_id, status: "pickup", created: new Date().toISOString(), live_mode: false, data: {} })

      dispatch = (await api.get(`/admin/delivery-dispatches/${dispatch.id}`, admin)).data.dispatch
      expect(dispatch.cancel).toMatchObject({ cancellable: true, requires_acknowledgement: true, fee_minor: 1299, fee: 12.99 })

      const unconfirmed = await refused(api.post(`/admin/delivery-dispatches/${dispatch.id}/cancel`, {}, admin))
      expect(unconfirmed.status).toBe(400)
      expect(unconfirmed.data.message).toContain("Confirm the courier fee")
      expect(fakeUber.cancels).toBe(0)

      const cancelled = (await api.post(`/admin/delivery-dispatches/${dispatch.id}/cancel`, { acknowledged_fee_minor: 1299 }, admin)).data.dispatch
      expect(cancelled).toMatchObject({ state: "cancelled", cancel_fee_minor: 1299 })
      expect(fakeUber.cancels).toBe(1)
      const fulfillment = (await api.get(`/admin/orders/${order.id}?fields=*fulfillments`, admin)).data.order.fulfillments[0]
      expect(fulfillment.canceled_at).toBeTruthy()

      // A late webhook for the cancelled delivery changes nothing.
      expect((await webhook({ kind: "event.delivery_status", id: "evt_b", delivery_id: dispatch.provider_delivery_id, status: "pickup_complete", created: new Date().toISOString(), live_mode: false, data: {} })).data.outcome).toBe("stale")
    })

    it("holds an ambiguous dispatch for recovery with the same idempotency key, never another provider", async () => {
      fakeUber.nextCreate = "drop"
      const { order } = await placeOrder(courierOptionId, true)
      let dispatch = await dispatchOf(order.id)
      expect(dispatch).toMatchObject({ state: "ambiguous", provider: "uber-direct", fulfillment_id: null, needs_attention: true })
      expect(dispatch.cancel.cancellable).toBe(false)
      // Uber did create it; we just never heard.
      expect(fakeUber.creates).toBe(1)

      // A webhook for the unknown delivery arrives first and waits.
      expect((await webhook({ kind: "event.delivery_status", id: "evt_early", delivery_id: "del_1", status: "pickup", created: new Date().toISOString(), live_mode: false, data: {} })).data.outcome).toBe("unmatched")

      dispatch = (await api.post(`/admin/delivery-dispatches/${dispatch.id}/retry`, {}, admin)).data.dispatch
      expect(dispatch).toMatchObject({ state: "dispatched", provider_delivery_id: "del_1", attempts: 2, provider_status: "pickup", courier_assigned: true })
      expect(dispatch.fulfillment_id).toBeTruthy()
      expect(fakeUber.creates).toBe(1)
      expect(await dispatchesFor(order.id)).toHaveLength(1)
    })

    it("assigns an own driver and requires proof of delivery", async () => {
      const { order } = await placeOrder(ownDriverOptionId, false)
      let dispatch = await dispatchOf(order.id)
      expect(dispatch).toMatchObject({ provider: "own-driver", state: "awaiting_assignment" })
      expect(dispatch.fulfillment_id).toBeTruthy()
      expect(fakeUber.creates).toBe(0)

      expect((await refused(api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "picked_up" }, admin))).status).toBe(400)
      const driver = (await api.post("/admin/delivery-drivers", { name: "Sam" }, admin)).data.driver
      dispatch = (await api.post(`/admin/delivery-dispatches/${dispatch.id}/assign`, { driver_id: driver.id }, admin)).data.dispatch
      expect(dispatch).toMatchObject({ state: "dispatched", driver_id: driver.id })

      expect((await api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "picked_up" }, admin)).data.outcome).toBe("applied")
      const noProof = await refused(api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "delivered" }, admin))
      expect(noProof.status).toBe(400)
      // A wall-clock time with no zone is ambiguous and refused.
      const noZone = await refused(
        api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "delivered", proof: { recipient_name: "A. Guest", delivered_at: "2026-12-04T10:00:00" } }, admin),
      )
      expect(noZone.status).toBe(400)
      const deliveredAt = new Date(Date.now() - 60_000)
      const local = deliveredAt.toISOString().replace("Z", "+00:00")
      const done = (
        await api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "delivered", proof: { recipient_name: "A. Guest", delivered_at: local } }, admin)
      ).data
      expect(done.outcome).toBe("applied")
      expect(done.dispatch).toMatchObject({ state: "delivered", proof: { recipient_name: "A. Guest", delivered_at: deliveredAt.toISOString() } })
      const again = (
        await api.post(`/admin/delivery-dispatches/${dispatch.id}/progress`, { status: "delivered", proof: { recipient_name: "Someone else", delivered_at: local } }, admin)
      ).data
      expect(again.outcome).toBe("duplicate")
      expect(again.dispatch.proof.recipient_name).toBe("A. Guest")
      await eventQueueDrained(getContainer())
      const fulfillment = (await api.get(`/admin/orders/${order.id}?fields=*fulfillments`, admin)).data.order.fulfillments[0]
      expect(fulfillment.delivered_at).toBeTruthy()
    })
  },
})
