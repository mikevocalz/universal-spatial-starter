// Square POS <-> Medusa sync against a real Medusa on a throwaway Postgres
// database (medusaIntegrationTestRunner), with Square replaced by a recorded
// test double for the REST API and by locally signed webhooks. These tests
// prove the server-side contract: Sandbox merchant binding, stock location
// selection, catalog/customer/order import, inventory in the configured
// direction, duplicate and out-of-order events, replay, concurrent workers,
// disconnect/reconnect isolation and refund reconciliation with no duplicate
// payment or stock change. They do NOT prove a real Square Sandbox account or
// any POS hardware (docs/evidence/MEDUSA-COMPLETE-SQUARE-POS-SYNC/EVIDENCE.md).
import { asValue } from "@medusajs/framework/awilix"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { runSquareSync } from "../../src/jobs/process-square-sync"
import squareSale from "../../src/subscribers/square-sale"
import { findSquareBookingCustomer } from "../../src/modules/square-sync/booking-customer"
import { dispatchOutbox, enqueueSale, processInbox, replayEvent } from "../../src/modules/square-sync/engine"
import { signSquarePayload } from "../../src/modules/square-sync/signature"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { medusaPorts, SQUARE_SYNC_API, SQUARE_TOKEN_BROKER, squareSyncDb } from "../../src/square-sync"
import { address, adminSession, eventQueueDrained, refused, type Api, type Headers } from "../helpers"
import { FakeSquare } from "../square-fake"

jest.setTimeout(240 * 1000)

const WEBHOOK_URL = "https://commerce.example.test/hooks/square-sync"
const WEBHOOK_KEY = "local-test-signature-key"
// Read by src/square-sync.ts on each request.
process.env.SQUARE_SYNC_WEBHOOK_URL = WEBHOOK_URL
process.env.SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY = WEBHOOK_KEY

const MERCHANT = "MLSANDBOX1"
const SQ_STORE = "LSTORE"
const SQ_WAREHOUSE = "LWAREHOUSE"

let sequence = 0
function event(type: string, object: Record<string, unknown>, eventId = `evt-${++sequence}`, merchant = MERCHANT, createdAt = new Date(Date.now() + sequence).toISOString()) {
  return JSON.stringify({ merchant_id: merchant, type, event_id: eventId, created_at: createdAt, data: { type: type.split(".")[0], id: eventId, object } })
}
const countEvent = (variation: string, location: string, quantity: string, calculatedAt: string, eventId?: string) =>
  event("inventory.count.updated", { inventory_counts: [{ catalog_object_id: variation, catalog_object_type: "ITEM_VARIATION", state: "IN_STOCK", location_id: location, quantity, calculated_at: calculatedAt }] }, eventId)

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api
    let container: MedusaContainer
    let seeded: SeedResult
    let admin: Headers
    let store: Headers
    let warehouse: string
    let oak: { variant: string; item: string }
    let walnut: { variant: string; item: string }
    let square: FakeSquare

    const db = () => squareSyncDb(container)
    const deliver = (body: string, signature = signSquarePayload(body, WEBHOOK_URL, WEBHOOK_KEY)) =>
      api.post("/hooks/square-sync", body, { headers: { "content-type": "application/json", "x-square-hmacsha256-signature": signature } })
    const stocked = async (item: string, location: string) =>
      (await container.resolve(Modules.INVENTORY).listInventoryLevels({ inventory_item_id: item, location_id: location }))[0]?.stocked_quantity
    const rows = <T = any>(sql: string, params: unknown[] = []) => db().query<T>(sql, params)

    async function connect(organization = "org_atelier", merchant = MERCHANT): Promise<string> {
      return (await api.post("/admin/square-sync", { organization_id: organization, merchant_id: merchant }, admin)).data.binding.id
    }
    async function selectLocations(binding: string, storeDirection = "square_to_medusa", warehouseDirection = "medusa_to_square") {
      await api.post(
        `/admin/square-sync/bindings/${binding}/locations`,
        {
          locations: [
            { square_location_id: SQ_STORE, stock_location_id: seeded.stockLocationId, inventory_direction: storeDirection },
            { square_location_id: SQ_WAREHOUSE, stock_location_id: warehouse, inventory_direction: warehouseDirection },
          ],
        },
        admin,
      )
    }
    const mapVariation = (binding: string, variation: string, variant: string, version = "1") =>
      api.post(`/admin/square-sync/bindings/${binding}/variations`, { square_item_id: "ITEM_OSLO", square_variation_id: variation, square_version: version, variant_id: variant }, admin)

    beforeEach(async () => {
      container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
      square = new FakeSquare()
      // No client is registered in production until a credential bridge exists (src/square-sync.ts).
      if (container.hasRegistration(SQUARE_SYNC_API)) container.register(SQUARE_SYNC_API, asValue(undefined))

      warehouse = (await container.resolve(Modules.STOCK_LOCATION).createStockLocations({ name: "Square warehouse" })).id
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Oslo stool",
            handle: "oslo-stool",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Material", values: ["Oak", "Walnut"] }],
            variants: [
              { title: "Oak", sku: "SQ-OAK", manage_inventory: true, options: { Material: "Oak" }, prices: [{ currency_code: "usd", amount: 300 }] },
              { title: "Walnut", sku: "SQ-WALNUT", manage_inventory: true, options: { Material: "Walnut" }, prices: [{ currency_code: "usd", amount: 300 }] },
            ],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      const ids: Record<string, { variant: string; item: string }> = {}
      for (const v of product.variants as { id: string; title: string }[]) {
        const variant = (await api.get(`/admin/products/${product.id}/variants/${v.id}?fields=*inventory_items`, admin)).data.variant
        const item = variant.inventory_items[0].inventory_item_id
        ids[v.title] = { variant: v.id, item }
        await api.post(`/admin/inventory-items/${item}/location-levels`, { location_id: seeded.stockLocationId, stocked_quantity: 10 }, admin)
      }
      oak = ids.Oak!
      walnut = ids.Walnut!
    })

    it("requires an explicit, current, merchant-scoped booking consent instead of any email match", async () => {
      const binding = await connect()
      await selectLocations(binding)
      const owner = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "booking-owner@atelier.test" })
      const other = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "booking-other@atelier.test" })
      const staffId = "booking-manager"
      await rows(
        `INSERT INTO square_pos_staff (id, organization_id, user_id, role)
         VALUES ('sqstaff_booking_test', 'org_atelier', $1, 'manager')`,
        [staffId]
      )
      await rows(
        `INSERT INTO square_customer_map (id, binding_id, square_customer_id, square_version, customer_id)
         VALUES ('sqcus_booking_test', $1, 'SQBOOKINGOWNER', '1', $2)`,
        [binding, other.id]
      )
      const scope = { actorId: staffId, bindingId: binding, merchantId: MERCHANT, locationId: SQ_STORE }
      const find = (id: string, overrides: Partial<typeof scope> = {}) => findSquareBookingCustomer(db(), { ...scope, ...overrides }, id)
      await expect(find(other.id)).resolves.toBeNull()
      await expect(find(owner.id)).resolves.toBeNull()

      // Synthetic fixture only. The Square importer never writes proof columns.
      await expect(rows(`UPDATE square_customer_map SET booking_customer_id = $1 WHERE id = 'sqcus_booking_test'`, [owner.id])).rejects.toThrow()
      await rows(
        `UPDATE square_customer_map SET booking_customer_id = $1,
           booking_consent_ref = 'synthetic-proof', booking_consent_expires_at = now() + interval '1 hour'
         WHERE id = 'sqcus_booking_test'`,
        [owner.id]
      )
      await expect(find(owner.id)).resolves.toBe("SQBOOKINGOWNER")
      await expect(find(other.id)).resolves.toBeNull()
      await expect(find(owner.id, { actorId: "other-manager" })).resolves.toBeNull()
      await expect(find(owner.id, { bindingId: "different-binding" })).resolves.toBeNull()
      await expect(find(owner.id, { merchantId: "different-merchant" })).resolves.toBeNull()
      await expect(find(owner.id, { locationId: "different-location" })).resolves.toBeNull()
      await rows(`UPDATE square_customer_map SET booking_consent_expires_at = now() - interval '1 second' WHERE id = 'sqcus_booking_test'`)
      await expect(find(owner.id)).resolves.toBeNull()
      await rows(`UPDATE square_customer_map SET booking_consent_expires_at = now() + interval '1 hour', square_deleted = true WHERE id = 'sqcus_booking_test'`)
      await expect(find(owner.id)).resolves.toBeNull()
      await rows(`UPDATE square_customer_map SET square_deleted = false, booking_customer_id = NULL, booking_consent_ref = NULL, booking_consent_expires_at = NULL WHERE id = 'sqcus_booking_test'`)
      await expect(find(owner.id)).resolves.toBeNull()
    })

    it("accepts only signed, scoped booking notifications and does not replay them into POS sync", async () => {
      const previous = process.env.SQUARE_SANDBOX_BOOKING_WEBHOOK_INTAKE
      try {
        const binding = await connect()
        await selectLocations(binding)
        const eventId = "booking-appt-test"
        const created = new Date(Date.now() + 1_000).toISOString()
        const booking = { id: "booking-id", location_id: SQ_STORE, version: 0, status: "ACCEPTED", customer_id: "private-id", customer_note: "réservé" }
        const notification = (merchant = MERCHANT, outerLocation = SQ_STORE, inner = booking, id = eventId, time = created, type = "booking.created") =>
          JSON.stringify({ merchant_id: merchant, location_id: outerLocation, event_id: id, created_at: time, type, data: { type: "booking", id: "booking-id:0", object: { booking: inner } } }, null, 2)
        const raw = notification()
        delete process.env.SQUARE_SANDBOX_BOOKING_WEBHOOK_INTAKE
        expect((await deliver(raw)).data).toEqual({ received: true, duplicate: false, ignored: true })
        process.env.SQUARE_SANDBOX_BOOKING_WEBHOOK_INTAKE = "1"
        expect((await refused(deliver(raw, signSquarePayload(raw, WEBHOOK_URL + "/", WEBHOOK_KEY)))).status).toBe(401)
        expect((await refused(deliver(raw.replace("réservé", "changed"), signSquarePayload(raw, WEBHOOK_URL, WEBHOOK_KEY)))).status).toBe(401)
        expect((await refused(deliver(notification(MERCHANT, SQ_WAREHOUSE)))).status).toBe(400)
        expect((await deliver(notification("unmapped-merchant"))).data.ignored).toBe(true)
        expect((await deliver(notification(MERCHANT, "unmapped-location", { ...booking, location_id: "unmapped-location" }))).data.ignored).toBe(true)
        expect((await deliver(notification(MERCHANT, SQ_STORE, booking, eventId, "2020-12-08T20:05:00Z"))).data.ignored).toBe(true)
        expect((await deliver(notification(MERCHANT, SQ_STORE, booking, eventId, created, "booking.custom_attribute.created"))).data.ignored).toBe(true)
        expect(await rows("SELECT id FROM square_inbox_event WHERE event_id = $1", [eventId])).toHaveLength(0)
        const replies = await Promise.all([deliver(raw), deliver(raw)])
        expect(replies.map((response) => response.data.duplicate).sort()).toEqual([false, true])
        expect((await deliver(notification(MERCHANT, SQ_STORE, { ...booking, status: "PENDING" }))).data.ignored).toBe(true)
        const stored = await rows("SELECT id, binding_id, status, status_reason, payload, duplicate_count FROM square_inbox_event WHERE event_id = $1", [eventId])
        expect(stored).toHaveLength(1)
        expect(stored[0]).toMatchObject({ binding_id: binding, status: "ignored", status_reason: "booking_projection_disabled", duplicate_count: 1 })
        expect(stored[0].payload.data.object.booking).toEqual({ id: "booking-id", location_id: SQ_STORE, version: 0, status: "ACCEPTED" })
        await expect(replayEvent(db(), stored[0].id)).resolves.toBe(false)
      } finally {
        if (previous === undefined) delete process.env.SQUARE_SANDBOX_BOOKING_WEBHOOK_INTAKE
        else process.env.SQUARE_SANDBOX_BOOKING_WEBHOOK_INTAKE = previous
      }
    })

    it("receives only signed, well-formed webhooks and stores each event id once", async () => {
      const binding = await connect()
      const body = event("order.created", { order_created: { order_id: "ORD1", version: 1, location_id: SQ_STORE, state: "OPEN" } }, "evt-signed")
      expect((await refused(deliver(body, "A".repeat(43) + "="))).status).toBe(401)
      expect((await refused(api.post("/hooks/square-sync", body, { headers: { "content-type": "application/json" } }))).status).toBe(401)
      const malformed = JSON.stringify({ merchant_id: MERCHANT, type: "payment.created", event_id: "evt-bad", created_at: new Date().toISOString(), data: { object: { payment: {} } } })
      expect((await refused(deliver(malformed))).status).toBe(400)

      expect((await deliver(body)).data).toEqual({ received: true, duplicate: false })
      expect((await deliver(body)).data).toEqual({ received: true, duplicate: true })
      const stored = await rows(`SELECT binding_id, status, duplicate_count FROM square_inbox_event WHERE event_id = 'evt-signed'`)
      expect(stored).toEqual([{ binding_id: binding, status: "pending", duplicate_count: 1 }])
    })

    it("automatically publishes new Square items to the mapped channel and preserves a merchant's later visibility edit", async () => {
      const binding = await connect()
      await api.post(`/admin/square-sync/bindings/${binding}/locations`, { locations: [{
        square_location_id: SQ_STORE, stock_location_id: seeded.stockLocationId, inventory_direction: "square_to_medusa", sales_channel_id: seeded.salesChannels.web,
      }] }, admin)
      const item = { id: "ITEM_NEW", type: "ITEM", version: 1, item_data: { name: "Square table", variations: [
        { id: "VNEW", version: 1, item_variation_data: { name: "Oak", price_money: { amount: 1950, currency: "USD" } } },
      ] } }
      await mapVariation(binding, "VMANUAL", oak.variant)
      const linkedItem = { id: "ITEM_MANUAL", type: "ITEM", version: 1, item_data: { name: "Already linked stool", variations: [
        { id: "VMANUAL", version: 1, item_variation_data: { name: "Oak" } },
      ] } }
      square.catalogObjects = [item, linkedItem]
      await deliver(countEvent("VNEW", SQ_STORE, "4", new Date().toISOString(), "first-inventory"))
      container.register(SQUARE_SYNC_API, asValue(square))
      await runSquareSync(container)
      expect((await api.get("/store/products?q=Already%20linked%20stool", store)).data.products).toEqual([])
      await runSquareSync(container)
      expect((await rows("SELECT status FROM square_inbox_event WHERE event_id = 'first-inventory'"))[0]).toEqual({ status: "processed" })
      const catalog = () => api.get("/store/products?q=Square%20table", store)
      const [product] = (await catalog()).data.products
      expect(product).toMatchObject({ title: "Square table", variants: [{ title: "Oak" }] })
      const maps = await rows("SELECT source, variant_id FROM square_variation_map WHERE binding_id = $1 AND square_variation_id = 'VNEW'", [binding])
      expect(maps).toEqual([{ source: "square_import", variant_id: product.variants[0].id }])
      await api.post(`/admin/products/${product.id}`, { status: "draft" }, admin)
      item.version = 2
      item.item_data.variations[0]!.version = 2
      item.item_data.variations[0]!.item_variation_data.price_money.amount = 2250
      await deliver(event("catalog.version.updated", { catalog_version: { updated_at: new Date().toISOString() } }))
      await runSquareSync(container)
      expect((await catalog()).data.products).toEqual([])
      const updated = (await api.get(`/admin/products/${product.id}?fields=*variants.prices`, admin)).data.product
      expect(updated).toMatchObject({ status: "draft", variants: [{ id: product.variants[0].id, prices: [expect.objectContaining({ amount: 22.5 })] }] })
    })

    it("registers every current no-SKU variation when retained historical variants exceed one query page", async () => {
      const binding = await connect()
      await api.post(`/admin/square-sync/bindings/${binding}/locations`, { locations: [{
        square_location_id: SQ_STORE, stock_location_id: seeded.stockLocationId, inventory_direction: "none", sales_channel_id: seeded.salesChannels.web,
      }] }, admin)
      const makeVariations = (prefix: string, version: number) => Array.from({ length: 101 }, (_, index) => ({
        id: `${prefix}-${index}`,
        version,
        item_variation_data: { name: `${prefix} ${index}`, price_money: { amount: 1000, currency: "USD" } },
      }))
      const item = {
        id: "ITEM_PAGED",
        type: "ITEM" as const,
        version: 1,
        item_data: { name: "Paged Square catalog", variations: makeVariations("OLD", 1) },
      }
      square.catalogObjects = [item]
      square.variations = makeVariations("OLD", 1)
      container.register(SQUARE_SYNC_API, asValue(square))
      await runSquareSync(container)
      expect((await rows("SELECT count(*)::int AS count FROM square_variation_map WHERE binding_id = $1 AND square_item_id = 'ITEM_PAGED' AND deleted_at IS NULL", [binding]))[0].count).toBe(101)

      // Square removes the old set and adds a new set. Medusa retains the
      // removed variants for order history, so the resulting product exceeds
      // one graph page even though only 101 variations are currently live.
      item.version = 2
      item.item_data.variations = makeVariations("NEW", 2)
      square.variations = makeVariations("NEW", 2)
      await deliver(event("catalog.version.updated", { catalog_version: { updated_at: new Date().toISOString() } }))
      await runSquareSync(container)
      const current = await rows<{ square_variation_id: string }>(
        "SELECT square_variation_id FROM square_variation_map WHERE binding_id = $1 AND square_item_id = 'ITEM_PAGED' AND square_variation_id LIKE 'NEW-%' AND deleted_at IS NULL",
        [binding],
      )
      expect(current).toHaveLength(101)
    })

    it("reads only the live catalog of the connected merchant and auto-publishes into its sales channel", async () => {
      const environment = process.env.SQUARE_ENVIRONMENT
      const originalFetch = globalThis.fetch
      const requests: string[] = []
      let listed = true
      process.env.SQUARE_ENVIRONMENT = "production"
      container.register(SQUARE_TOKEN_BROKER, asValue({ grantedScopes: async () => ["ITEMS_READ"], token: async () => "fixture-catalog-token" }))
      try {
        globalThis.fetch = async (url, init) => {
          const target = new URL(String(url))
          if (target.origin !== "https://connect.squareup.com") return originalFetch(url, init)
          expect(init?.method).toBe("GET")
          expect(target.pathname).toBe("/v2/catalog/list")
          const type = target.searchParams.get("types")!
          requests.push(type)
          return Response.json({ objects: type === "ITEM" && listed ? [{ id: "LIVEITEM", type, version: 1, item_data: {
            name: "Live catalog bench", image_ids: ["PHOTO"], variations: [{ id: "LIVEVAR", version: 1, item_variation_data: { name: "Oak", sku: "LIVE-OAK" } }],
          } }] : type.includes("IMAGE") ? [{ id: "PHOTO", type: "IMAGE", image_data: { url: "https://images.example.test/bench.jpg" } }] : [] })
        }
        const binding = await connect()
        await api.post(`/admin/square-sync/bindings/${binding}/locations`, { locations: [{
          square_location_id: SQ_STORE, stock_location_id: seeded.stockLocationId, inventory_direction: "none", sales_channel_id: seeded.salesChannels.web,
        }] }, admin)
        expect(await runSquareSync(container)).toMatchObject({ catalog: { completed: 1, failed: 0 } })
        expect(requests).toContain("ITEM")
        expect((await api.get("/store/products?q=Live%20catalog%20bench", store)).data.products).toMatchObject([{ title: "Live catalog bench", thumbnail: "https://images.example.test/bench.jpg" }])
        expect((await rows("SELECT environment FROM square_binding WHERE id = $1", [binding]))[0]).toEqual({ environment: "production" })
        listed = false
        await deliver(event("catalog.version.updated", { catalog_version: { updated_at: new Date().toISOString() } }))
        expect(await runSquareSync(container)).toMatchObject({ catalog: { completed: 1, failed: 0 } })
        expect((await api.get("/store/products?q=Live%20catalog%20bench", store)).data.products).toEqual([])
        expect((await api.get("/store/products?q=Oslo%20stool", store)).data.products).toHaveLength(1)
      } finally {
        globalThis.fetch = originalFetch
        container.register(SQUARE_TOKEN_BROKER, asValue(undefined))
        if (environment === undefined) delete process.env.SQUARE_ENVIRONMENT
        else process.env.SQUARE_ENVIRONMENT = environment
      }
    })

    it("connects a Sandbox merchant, selects stock locations and imports catalog, customers and orders without charging", async () => {
      const binding = await connect()
      expect((await connect()) === binding).toBe(true) // idempotent for the same pair
      expect((await refused(api.post("/admin/square-sync", { organization_id: "org_other", merchant_id: MERCHANT }, admin))).status).toBe(409)
      await selectLocations(binding)
      expect((await refused(api.post(`/admin/square-sync/bindings/${binding}/locations`, { locations: [{ square_location_id: "LX", stock_location_id: "sloc_missing", inventory_direction: "none" }] }, admin))).status).toBe(400)

      // Without a registered Square client the import fails closed.
      expect((await refused(api.post(`/admin/square-sync/bindings/${binding}/import`, {}, admin))).status).toBe(503)

      const customer = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "ada@atelier.test" })
      square.variations = [
        { id: "VOAK", version: 5, item_variation_data: { item_id: "ITEM_OSLO", sku: "SQ-OAK" } },
        { id: "VWALNUT", version: 7, item_variation_data: { item_id: "ITEM_OSLO", sku: "SQ-WALNUT" } },
        { id: "VUNKNOWN", version: 2, item_variation_data: { item_id: "ITEM_X", sku: "NOT-IN-MEDUSA" } },
      ]
      square.customers = [
        { id: "CADA", version: 3, email_address: "Ada@Atelier.test" },
        { id: "CNEW", version: 1, email_address: "new@atelier.test" },
      ]
      square.orders = [
        { id: "ORDPOS1", version: 4, location_id: SQ_STORE, state: "COMPLETED", customer_id: "CADA", total_money: { amount: 2500, currency: "USD" } },
        { id: "ORDELSEWHERE", version: 1, location_id: "LUNSELECTED", state: "COMPLETED", total_money: { amount: 100, currency: "USD" } },
      ]
      container.register(SQUARE_SYNC_API, asValue(square))
      const result = (await api.post(`/admin/square-sync/bindings/${binding}/import`, { catalog: true, customers: true, orders: true }, admin)).data
      expect(result.catalog).toEqual({ mapped: 2, unmatched: 1, deleted: 0, taken: 0, categories: 0, modifier_lists: 0 })
      expect(result.customers).toEqual({ seen: 2, updated: 2 })
      expect(result.orders).toEqual({ seen: 1, updated: 1 })

      const maps = await rows(`SELECT square_variation_id, variant_id, inventory_item_id, square_version FROM square_variation_map WHERE binding_id = $1 ORDER BY square_variation_id`, [binding])
      expect(maps).toEqual([
        { square_variation_id: "VOAK", variant_id: oak.variant, inventory_item_id: oak.item, square_version: "5" },
        { square_variation_id: "VWALNUT", variant_id: walnut.variant, inventory_item_id: walnut.item, square_version: "7" },
      ])
      const linked = await rows(`SELECT square_customer_id, customer_id, email_hash IS NOT NULL AS hashed FROM square_customer_map WHERE binding_id = $1 ORDER BY square_customer_id`, [binding])
      expect(linked).toEqual([
        { square_customer_id: "CADA", customer_id: customer.id, hashed: true },
        { square_customer_id: "CNEW", customer_id: null, hashed: true },
      ])
      // Medusa never creates a customer from Square, and never stores the address in the sync ledger.
      expect(await container.resolve(Modules.CUSTOMER).listCustomers({ email: "new@atelier.test" })).toHaveLength(0)

      // A re-import with an older catalog version changes nothing.
      square.variations = [{ id: "VOAK", version: 4, item_variation_data: { item_id: "ITEM_OSLO", sku: "SQ-OAK" } }]
      await api.post(`/admin/square-sync/bindings/${binding}/import`, { catalog: true }, admin)
      expect((await rows(`SELECT square_version FROM square_variation_map WHERE square_variation_id = 'VOAK'`))[0].square_version).toBe("5")

      const overview = (await api.get("/admin/square-sync", admin)).data
      expect(overview.capabilities).toEqual({ webhook: true, square_api: true, environment: "sandbox" })
      expect(overview.conflicts.map((c: { kind: string; subject: string }) => `${c.kind}:${c.subject}`)).toEqual(["unmapped_variation:VUNKNOWN"])
      // Importing POS orders never creates a Medusa order, payment or stock change.
      expect(await container.resolve(Modules.PAYMENT).listPayments({})).toHaveLength(0)
      expect(await stocked(oak.item, seeded.stockLocationId)).toBe(10)
    })

    it("applies Square counts once and newest-first, across duplicates, reordering, replay and concurrent workers", async () => {
      const binding = await connect()
      await selectLocations(binding)
      await mapVariation(binding, "VOAK", oak.variant)
      await mapVariation(binding, "VWALNUT", walnut.variant)

      const t = (minute: number) => `2026-12-01T10:${String(minute).padStart(2, "0")}:00Z`
      // Delivered out of order: 10:01 (7), 10:05 (4), 10:03 (9), then a duplicate of 10:05.
      await deliver(countEvent("VOAK", SQ_STORE, "7", t(1), "cnt-1"))
      const newest = countEvent("VOAK", SQ_STORE, "4", t(5), "cnt-5")
      await deliver(newest)
      await deliver(countEvent("VOAK", SQ_STORE, "9", t(3), "cnt-3"))
      await deliver(newest)
      // Walnut changes in parallel; the warehouse count is for a Medusa-owned location and must be ignored.
      for (let i = 1; i <= 6; i++) await deliver(countEvent("VWALNUT", SQ_STORE, String(20 + i), t(i)))
      await deliver(countEvent("VOAK", SQ_WAREHOUSE, "99", t(9), "cnt-warehouse"))

      const ports = medusaPorts(container)
      const runs = await Promise.all([1, 2, 3, 4].map(() => processInbox(db(), ports)))
      const total = runs.reduce((sum, r) => sum + r.processed + r.ignored + r.conflict + r.failed, 0)
      expect(total).toBe(10) // each stored event handled exactly once by one of the workers
      expect(runs.reduce((sum, r) => sum + r.failed, 0)).toBe(0)

      expect(await stocked(oak.item, seeded.stockLocationId)).toBe(4)
      expect(await stocked(walnut.item, seeded.stockLocationId)).toBe(26)
      expect(await stocked(oak.item, warehouse)).toBeUndefined()
      expect((await rows(`SELECT duplicate_count FROM square_inbox_event WHERE event_id = 'cnt-5'`))[0].duplicate_count).toBe(1)

      // Replaying the oldest count re-runs it and changes nothing.
      const [old] = await rows<{ id: string }>(`SELECT id FROM square_inbox_event WHERE event_id = 'cnt-1'`)
      expect((await api.post(`/admin/square-sync/inbox/${old!.id}/replay`, {}, admin)).data.queued).toBe(true)
      await api.post("/admin/square-sync/process", {}, admin)
      expect(await stocked(oak.item, seeded.stockLocationId)).toBe(4)
      expect((await rows(`SELECT status, status_reason FROM square_inbox_event WHERE id = $1`, [old!.id]))[0]).toEqual({ status: "processed", status_reason: "no_newer_counts" })

      // A count for an unregistered variation is held as a conflict, not guessed.
      await deliver(countEvent("VGHOST", SQ_STORE, "3", t(10), "cnt-ghost"))
      await processInbox(db(), ports)
      expect((await rows(`SELECT status FROM square_inbox_event WHERE event_id = 'cnt-ghost'`))[0].status).toBe("conflict")
      expect(await rows(`SELECT kind, subject FROM square_conflict WHERE binding_id = $1 AND status = 'open'`, [binding])).toEqual([{ kind: "unmapped_variation", subject: "VGHOST" }])

      // A failing stock write rolls the watermark back, is not retried at once, and applies on replay.
      await deliver(countEvent("VWALNUT", SQ_STORE, "50", t(30), "cnt-fail"))
      const broken = { ...ports, setStockedQuantity: async () => Promise.reject(new Error("inventory unavailable")) }
      expect((await processInbox(db(), broken)).failed).toBe(1)
      expect(await processInbox(db(), ports)).toEqual({ processed: 0, ignored: 0, conflict: 0, failed: 0 })
      const [failed] = await rows<{ id: string; status: string; status_reason: string; attempts: number }>(`SELECT id, status, status_reason, attempts FROM square_inbox_event WHERE event_id = 'cnt-fail'`)
      expect(failed).toMatchObject({ status: "failed", status_reason: "handler_error", attempts: 1 })
      expect(await stocked(walnut.item, seeded.stockLocationId)).toBe(26)
      await api.post(`/admin/square-sync/inbox/${failed!.id}/replay`, {}, admin)
      expect((await processInbox(db(), ports)).processed).toBe(1)
      expect(await stocked(walnut.item, seeded.stockLocationId)).toBe(50)
    })

    it("pushes an online sale at a Medusa-owned location to Square once, with a stable idempotency key", async () => {
      const binding = await connect()
      // Here the seeded (shipping) location is Medusa-owned.
      await selectLocations(binding, "medusa_to_square", "square_to_medusa")
      await mapVariation(binding, "VOAK", oak.variant)

      let cart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@atelier.test" }, store)).data.cart
      cart = (await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: oak.variant, quantity: 2 }, store)).data.cart
      await api.post(`/store/carts/${cart.id}`, { shipping_address: address("10001") }, store)
      await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: seeded.shippingOptionId }, store)
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
      const order = (await api.post(`/store/carts/${cart.id}/complete`, {}, store)).data.order as { id: string }
      await eventQueueDrained(container)

      // The event bus already ran the subscriber; a redelivery queues nothing new.
      await squareSale({ event: { name: "order.placed", data: { id: order.id } }, container } as never)
      const queued = await rows(`SELECT idempotency_key, payload, status FROM square_outbox WHERE binding_id = $1`, [binding])
      expect(queued).toHaveLength(1)
      expect(queued[0].payload).toMatchObject({ catalog_object_id: "VOAK", location_id: SQ_STORE, quantity: "2", from_state: "IN_STOCK", to_state: "SOLD" })

      // A Square count echoing the sale at this Medusa-owned location is ignored.
      await deliver(countEvent("VOAK", SQ_STORE, "0", new Date().toISOString(), "cnt-echo"))
      await processInbox(db(), medusaPorts(container))
      expect(await stocked(oak.item, seeded.stockLocationId)).toBe(10)

      // First send fails, the retry reuses the key, then nothing is left to send.
      square.failNextWrite = true
      expect(await dispatchOutbox(db(), square)).toEqual({ sent: 0, failed: 1 })
      expect(await dispatchOutbox(db(), square, { now: new Date(Date.now() + 5 * 60_000) })).toEqual({ sent: 1, failed: 0 })
      expect(await dispatchOutbox(db(), square, { now: new Date(Date.now() + 60 * 60_000) })).toEqual({ sent: 0, failed: 0 })
      expect(square.writes.map((w) => w.key)).toEqual([queued[0].idempotency_key, queued[0].idempotency_key])
      expect(square.writes.every((w) => w.merchantId === MERCHANT)).toBe(true)
    })

    it("records POS payments and refunds without charging, quarantines mismatches and reconciles refunds", async () => {
      const binding = await connect()
      await selectLocations(binding)
      square.orders = [{ id: "ORDPOS1", version: 2, location_id: SQ_STORE, state: "COMPLETED", total_money: { amount: 2500, currency: "USD" } }]
      container.register(SQUARE_SYNC_API, asValue(square))
      await api.post(`/admin/square-sync/bindings/${binding}/import`, { catalog: false, orders: true }, admin)

      const payment = (status: string, updated: string, amount = 2500) => ({
        payment: { id: "PAY1", order_id: "ORDPOS1", location_id: SQ_STORE, amount_money: { amount, currency: "USD" }, status, updated_at: updated },
      })
      const created = event("payment.created", payment("APPROVED", "2026-12-01T10:00:00Z"))
      await deliver(created)
      await deliver(created)
      await deliver(event("payment.updated", payment("COMPLETED", "2026-12-01T10:02:00Z")))
      await deliver(event("payment.updated", payment("APPROVED", "2026-12-01T10:01:00Z"))) // late, older
      await deliver(event("order.updated", { order_updated: { order_id: "ORDPOS1", version: 1, location_id: SQ_STORE, state: "OPEN" } })) // stale version
      await deliver(event("refund.created", { refund: { id: "REF1", payment_id: "PAY1", amount_money: { amount: 1000, currency: "USD" }, status: "PENDING", updated_at: "2026-12-01T11:00:00Z" } }))
      await deliver(event("refund.updated", { refund: { id: "REF1", payment_id: "PAY1", amount_money: { amount: 1000, currency: "USD" }, status: "COMPLETED", updated_at: "2026-12-01T11:05:00Z" } }))
      await deliver(event("payment.updated", payment("COMPLETED", "2026-12-01T12:00:00Z", 9999), "evt-mismatch"))
      await processInbox(db(), medusaPorts(container))

      expect(await rows(`SELECT payment_id, amount_minor, status FROM square_external_payment WHERE binding_id = $1`, [binding])).toEqual([
        { payment_id: "PAY1", amount_minor: 2500, status: "COMPLETED" },
      ])
      expect((await rows(`SELECT status, status_reason FROM square_inbox_event WHERE event_id = 'evt-mismatch'`))[0]).toEqual({ status: "conflict", status_reason: "payment_mismatch" })
      expect((await rows(`SELECT square_version, state FROM square_external_order WHERE square_order_id = 'ORDPOS1'`))[0]).toEqual({ square_version: "2", state: "COMPLETED" })

      const report = (await api.get(`/admin/square-sync/bindings/${binding}/reconciliation`, admin)).data
      expect(report.orders).toEqual([
        { square_order_id: "ORDPOS1", state: "COMPLETED", currency: "USD", total_minor: 2500, paid_minor: 2500, refunded_minor: 1000, payment_count: 1, balance: "partially_refunded" },
      ])
      expect(report.payments_without_order).toBe(0)
      // Square money never enters Medusa's payment module (Stripe stays separate) and stock is untouched.
      expect(await container.resolve(Modules.PAYMENT).listPayments({})).toHaveLength(0)
      expect(await stocked(oak.item, seeded.stockLocationId)).toBe(10)

      const [conflict] = (await api.get("/admin/square-sync", admin)).data.conflicts as { id: string; kind: string }[]
      expect(conflict!.kind).toBe("payment_mismatch")
      expect((await api.post(`/admin/square-sync/conflicts/${conflict!.id}/resolve`, {}, admin)).data.resolved).toBe(true)
    })

    it("disconnects and reconnects without leaking mappings, queued events or writes into the new connection", async () => {
      const first = await connect("org_a")
      await selectLocations(first)
      await mapVariation(first, "VOAK", oak.variant)
      await deliver(countEvent("VOAK", SQ_STORE, "1", new Date().toISOString(), "cnt-before"))
      await enqueueSale(db(), { orderId: "order_old", lines: [{ lineId: "l1", inventoryItemId: oak.item, stockLocationId: warehouse, quantity: 1 }] })

      expect((await api.post(`/admin/square-sync/bindings/${first}/disconnect`, {}, admin)).data.disconnected).toBe(true)
      expect((await rows(`SELECT status, status_reason FROM square_inbox_event WHERE event_id = 'cnt-before'`))[0]).toEqual({ status: "ignored", status_reason: "binding_disconnected" })
      expect((await rows(`SELECT status FROM square_outbox WHERE binding_id = $1`, [first]))[0].status).toBe("cancelled")
      expect(await rows(`SELECT id FROM square_location_map WHERE binding_id = $1 AND deleted_at IS NULL`, [first])).toHaveLength(0)

      // While disconnected an event is kept for audit but never applied.
      await deliver(countEvent("VOAK", SQ_STORE, "2", new Date().toISOString(), "cnt-during"))
      expect((await rows(`SELECT binding_id, status, status_reason FROM square_inbox_event WHERE event_id = 'cnt-during'`))[0]).toEqual({ binding_id: null, status: "ignored", status_reason: "no_active_binding" })

      // The same merchant reconnects to another organization: a clean binding.
      const second = await connect("org_b")
      expect(second).not.toBe(first)
      expect(await rows(`SELECT id FROM square_variation_map WHERE binding_id = $1`, [second])).toHaveLength(0)
      expect(await rows(`SELECT id FROM square_location_map WHERE binding_id = $1`, [second])).toHaveLength(0)
      const [before] = await rows<{ id: string }>(`SELECT id FROM square_inbox_event WHERE event_id = 'cnt-before'`)
      expect((await refused(api.post(`/admin/square-sync/inbox/${before!.id}/replay`, {}, admin))).status).toBe(409)

      // Until the new organization selects locations, counts change nothing and nothing is sent.
      await deliver(countEvent("VOAK", SQ_STORE, "3", new Date().toISOString(), "cnt-after"))
      await processInbox(db(), medusaPorts(container))
      expect(await stocked(oak.item, seeded.stockLocationId)).toBe(10)
      expect(await dispatchOutbox(db(), square)).toEqual({ sent: 0, failed: 0 })
      expect(square.writes).toHaveLength(0)
      // The old organization cannot take the merchant back while the new binding is active.
      expect((await refused(api.post("/admin/square-sync", { organization_id: "org_a", merchant_id: MERCHANT }, admin))).status).toBe(409)
      // A revocation event retires the new binding too.
      await deliver(event("oauth.authorization.revoked", { revocation: { revoked_at: new Date().toISOString() } }, "evt-revoked"))
      await processInbox(db(), medusaPorts(container))
      expect((await rows(`SELECT state FROM square_binding WHERE id = $1`, [second]))[0].state).toBe("disconnected")
    })
  },
})
