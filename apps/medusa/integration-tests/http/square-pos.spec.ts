// The Square point of sale against a real Medusa on a throwaway Postgres
// database (medusaIntegrationTestRunner), with Square replaced by the recorded
// double in ../square-fake.ts. These tests prove the server-side contract the
// POS and box office rely on: staff roles and cross-organization denial, staff
// carts priced by Medusa, one Square order and one Medusa order per sale even
// on retries and concurrent requests, split tender with rollback when a
// payment fails or Medusa cannot create the order, Terminal and device
// payments verified server-side, refunds recorded on both sides, register
// sessions with expected cash and variance, recovery of a checkout a crashed
// worker left paid but without an order, and the outbox resending an
// inventory write under the same key after its worker died mid-send. They do
// NOT prove the real Square Sandbox (http/square-sandbox.spec.ts) or any
// hardware.
import { setTimeout as delay } from "node:timers/promises"

import { asValue } from "@medusajs/framework/awilix"
import type { MedusaContainer, SearchTypes } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { SQUARE_POS_PROVIDER_ID } from "../../src/modules/square-pos-payment"
import { dispatchOutbox, enqueueSale } from "../../src/modules/square-sync/engine"
import { advanceCheckout, recoverCheckouts, verifyCheckout, type PosMedusaPorts } from "../../src/modules/square-sync/pos"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { posMedusaPorts } from "../../src/square-pos"
import { SQUARE_SYNC_API, SQUARE_TOKEN_BROKER, squareSyncDb, type TokenBroker } from "../../src/square-sync"
import { adminSession, refused, type Api, type Headers } from "../helpers"
import { FakeSquare } from "../square-fake"

jest.setTimeout(300 * 1000)

const MERCHANT = "MLPOS1"
const LOC = "LSTORE"
const key = (label: string) => `${label}-${Math.random().toString(36).slice(2, 12)}`

const testIndexedCatalog = process.env.CATALOG_SEARCH_STACK_TEST === "true"
if (testIndexedCatalog) {
  const local = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host)
  const endpoints = [process.env.MEILISEARCH_ORIGIN, process.env.MEILISEARCH_STAFF_ORIGIN]
  if (process.env.CATALOG_SEARCH_MODE !== "meilisearch" || !local(process.env.DB_HOST ?? "") ||
      endpoints.some((origin) => !origin || !local(new URL(origin).hostname))) {
    throw new Error("Catalog search stack tests require disposable local PostgreSQL and both Meilisearch deployments.")
  }
}

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api
    let container: MedusaContainer
    let seeded: SeedResult
    let manager: Headers
    let square: FakeSquare
    let binding: string
    let variant: string
    let item: string

    const db = () => squareSyncDb(container)
    const rows = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => db().query<T>(sql, params)
    const stocked = async () => (await container.resolve(Modules.INVENTORY).listInventoryLevels({ inventory_item_id: item, location_id: seeded.stockLocationId }))[0]
    async function cart(headers = manager, quantity = 2): Promise<{ id: string; total: { amount: number } }> {
      const created = (await api.post("/admin/square-pos/carts", { square_location_id: LOC }, headers)).data.cart
      return (await api.post(`/admin/square-pos/carts/${created.id}/lines`, { variant_id: variant, quantity }, headers)).data.cart
    }
    const checkout = (body: Record<string, unknown>, headers = manager) => api.post("/admin/square-pos/checkouts", { square_location_id: LOC, ...body }, headers)
    async function setRole(headers: Headers, role: "manager" | "cashier" | "viewer") {
      const userId = JSON.parse(Buffer.from(headers.headers.authorization!.split(".")[1]!, "base64url").toString()).actor_id as string
      await db().query(
        `INSERT INTO square_pos_staff (id, organization_id, user_id, role) VALUES ('sqstaff_' || md5(random()::text), 'org_pos', $1, $2)
         ON CONFLICT (organization_id, user_id) WHERE deleted_at IS NULL DO UPDATE SET role = EXCLUDED.role`,
        [userId, role]
      )
    }

    beforeEach(async () => {
      container = getContainer()
      seeded = await seedStore(container)
      manager = await adminSession(container, "manager@atelier.test")
      square = new FakeSquare()
      container.register(SQUARE_SYNC_API, asValue(square))
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Lumen candle",
            handle: "lumen-candle",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Size", values: ["One"] }],
            variants: [{ title: "One", sku: "POS-CANDLE", manage_inventory: true, options: { Size: "One" }, prices: [{ currency_code: "usd", amount: 25 }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          manager
        )
      ).data.product
      variant = product.variants[0].id
      item = (await api.get(`/admin/products/${product.id}/variants/${variant}?fields=*inventory_items`, manager)).data.variant.inventory_items[0].inventory_item_id
      await api.post(`/admin/inventory-items/${item}/location-levels`, { location_id: seeded.stockLocationId, stocked_quantity: 20 }, manager)

      binding = (await api.post("/admin/square-sync", { organization_id: "org_pos", merchant_id: MERCHANT }, manager)).data.binding.id
      await api.post(
        `/admin/square-sync/bindings/${binding}/locations`,
        { locations: [{ square_location_id: LOC, stock_location_id: seeded.stockLocationId, inventory_direction: "medusa_to_square", region_id: seeded.regionId, sales_channel_id: seeded.salesChannels.web }] },
        manager
      )
    })

    it("gives the connecting staff member the manager role and enforces roles and organizations on every route", async () => {
      const me = (await api.get(`/admin/square-pos/me?square_location_id=${LOC}`, manager)).data
      expect(me.role).toBe("manager")
      expect(me.permissions).toContain("refund")

      const outsider = await adminSession(container, "outsider@atelier.test")
      expect((await api.get(`/admin/square-pos/me?square_location_id=${LOC}`, outsider)).data).toMatchObject({ role: null, permissions: [] })
      // No role in this organization: the location, its carts and checkouts look like they do not exist.
      expect((await refused(api.post("/admin/square-pos/carts", { square_location_id: LOC }, outsider))).status).toBe(404)
      const c = await cart()
      expect((await refused(api.get(`/admin/square-pos/carts/${c.id}`, outsider))).status).toBe(404)
      const sale = (await checkout({ cart_id: c.id, tenders: [{ type: "card", source_id: "cnon:card-nonce-ok" }], idempotency_key: key("ck") })).data.checkout
      expect((await refused(api.get(`/admin/square-pos/checkouts/${sale.id}`, outsider))).status).toBe(404)
      expect((await api.get(`/admin/square-sync/inbox?binding_id=${binding}`, outsider)).data.rows).toEqual([])
      expect((await api.get(`/admin/square-sync/audit`, outsider)).data.rows).toEqual([])

      // A second organization's manager cannot reach the first one's sale.
      const other = await adminSession(container, "other-org@atelier.test")
      await db().query(`INSERT INTO square_pos_staff (id, organization_id, user_id, role) VALUES ('sqstaff_other', 'org_other', $1, 'manager')`, [
        JSON.parse(Buffer.from(other.headers.authorization!.split(".")[1]!, "base64url").toString()).actor_id,
      ])
      expect((await refused(api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { reason: "x", idempotency_key: key("rf") }, other))).status).toBe(404)
      expect((await refused(api.post(`/admin/square-sync/bindings/${binding}/disconnect`, {}, other))).status).toBe(404)

      // A cashier sells but may not refund, void, discount or manage staff.
      const cashier = await adminSession(container, "cashier@atelier.test")
      await setRole(cashier, "cashier")
      expect((await refused(api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { reason: "x", idempotency_key: key("rf") }, cashier))).status).toBe(403)
      expect((await refused(api.get(`/admin/square-pos/staff?square_location_id=${LOC}`, cashier))).status).toBe(403)
      const cc = await cart(cashier, 1)
      expect((await refused(api.post(`/admin/square-pos/carts/${cc.id}/promotions`, { code: "NOPE" }, cashier))).status).toBe(403)
    })

    it("charges a card once for a cart, creates one Medusa order, and answers retries and races with the same sale", async () => {
      const c = await cart()
      expect(c.total.amount).toBe(5000)
      const body = { cart_id: c.id, tenders: [{ type: "card", source_id: "cnon:card-nonce-ok" }], idempotency_key: key("card") }
      const [first, again] = await Promise.all([checkout(body), checkout(body).catch((e: { response: { status: number; data: unknown } }) => e.response)])
      const sale = first.data.checkout
      expect(sale.status).toBe("completed")
      expect(sale.total).toEqual({ amount: 5000, currency: "USD" })
      expect(sale.payments).toHaveLength(1)
      expect(sale.payments[0]).toMatchObject({ tender_type: "card", status: "completed", last_4: "1111" })
      // The racing duplicate either answered the same sale or saw it in progress; it never charged.
      if (again.status === 200) expect((again.data as { checkout: { id: string } }).checkout.id).toBe(sale.id)
      else expect(again.status).toBe(409)
      const replay = (await checkout(body)).data.checkout
      expect(replay.id).toBe(sale.id)
      expect(square.calls.filter((c) => c.startsWith("createPayment"))).toHaveLength(1)
      expect(square.calls.filter((c) => c === "payOrder")).toHaveLength(1)

      // A second attempt for the same cart is refused: one live checkout per cart, and the cart is paid.
      expect((await refused(checkout({ ...body, idempotency_key: key("card2") }))).status).toBe(409)
      // The same key with a different body is refused too.
      expect((await refused(checkout({ ...body, note: "changed" }))).status).toBe(409)

      const order = (await api.get(`/admin/orders/${sale.medusa_order_id}?fields=*payment_collections.payments`, manager)).data.order
      const payments = order.payment_collections.flatMap((p: { payments: { provider_id: string; captured_at: string | null }[] }) => p.payments)
      expect(payments).toHaveLength(1)
      expect(payments[0]).toMatchObject({ provider_id: SQUARE_POS_PROVIDER_ID })
      expect(payments[0].captured_at).toBeTruthy()
      expect(await container.resolve(Modules.ORDER).listOrders({})).toHaveLength(1)
      // The Square order Medusa charged against matches Medusa's totals.
      const sq = square.posOrders.get(sale.square_order_id)!
      expect(sq.total_money).toEqual({ amount: 5000, currency: "USD" })
      expect(sq.line_items?.[0]).toMatchObject({ quantity: "2", base_price_money: { amount: 2500, currency: "USD" } })
      // The ledger records the Square order against its Medusa order.
      expect(await rows(`SELECT medusa_order_id FROM square_external_order WHERE square_order_id = $1`, [sale.square_order_id])).toEqual([{ medusa_order_id: sale.medusa_order_id }])
      // The cart is closed to edits once paid.
      expect((await refused(api.post(`/admin/square-pos/carts/${c.id}/lines`, { variant_id: variant, quantity: 1 }, manager))).status).toBe(409)
    })

    it("splits card and cash on one Square order, counts the drawer, and reports the variance at close", async () => {
      const opened = (await api.post("/admin/square-pos/registers/front-1/open", { square_location_id: LOC, opening_float_minor: 10_000, idempotency_key: key("open") }, manager)).data.session
      expect((await refused(api.post("/admin/square-pos/registers/front-1/open", { square_location_id: LOC, opening_float_minor: 0, idempotency_key: key("open2") }, manager))).status).toBe(409)
      const c = await cart()
      const sale = (
        await checkout({
          cart_id: c.id,
          register_id: "front-1",
          tenders: [
            { type: "card", source_id: "cnon:card-nonce-ok", amount_minor: 3000 },
            { type: "cash", amount_minor: 2000, amount_tendered_minor: 5000 },
          ],
          idempotency_key: key("split"),
        })
      ).data.checkout
      expect(sale.status).toBe("completed")
      expect(sale.payments.map((p: { tender_type: string; amount: { amount: number } }) => [p.tender_type, p.amount.amount])).toEqual([
        ["card", 3000],
        ["cash", 2000],
      ])
      expect(sale.payments[1].change_due).toEqual({ amount: 3000, currency: "USD" })
      expect(square.posOrders.get(sale.square_order_id)!.tenders).toHaveLength(2)

      await api.post(`/admin/square-pos/register-sessions/${opened.id}/cash-movements`, { type: "paid_out", amount_minor: 500, reason: "Window cleaner", idempotency_key: key("out") }, manager)
      const current = (await api.get(`/admin/square-pos/registers/front-1/current?square_location_id=${LOC}`, manager)).data.session
      // 100.00 float + 50.00 handed over - 30.00 change - 5.00 paid out
      expect(current.expected_cash).toEqual({ amount: 11_500, currency: "USD" })
      const closed = (await api.post(`/admin/square-pos/register-sessions/${opened.id}/close`, { counted_cash_minor: 11_400 }, manager)).data.session
      expect(closed).toMatchObject({ status: "closed", counted_cash: { amount: 11_400 }, variance: { amount: -100 } })
      expect((await refused(api.get(`/admin/square-pos/registers/front-1/current?square_location_id=${LOC}`, manager))).data.code).toBe("register_closed")

      // Cash with no open register is refused before Square is called.
      const c2 = await cart()
      const before = square.calls.length
      expect((await refused(checkout({ cart_id: c2.id, register_id: "front-1", tenders: [{ type: "cash", amount_tendered_minor: 5000 }], idempotency_key: key("cash") }))).data.code).toBe("register_closed")
      expect(square.calls.length).toBe(before)
      // Tender amounts must add up to Medusa's total.
      expect((await refused(checkout({ cart_id: c2.id, tenders: [{ type: "card", source_id: "a", amount_minor: 100 }, { type: "card", source_id: "b", amount_minor: 100 }], idempotency_key: key("bad") }))).data.code).toBe("amount_mismatch")
    })

    it("cancels the approved part of a split tender when another part is declined, and creates no order", async () => {
      const c = await cart()
      const sale = (
        await checkout({
          cart_id: c.id,
          tenders: [
            { type: "card", source_id: "cnon:card-nonce-ok", amount_minor: 2500 },
            { type: "card", source_id: "cnon:card-nonce-declined", amount_minor: 2500 },
          ],
          idempotency_key: key("decline"),
        })
      ).data.checkout
      expect(sale.status).toBe("failed")
      expect(sale.failure_code).toBe("GENERIC_DECLINE")
      const approved = [...square.payments.values()].find((p) => p.amount_money?.amount === 2500 && p.status !== "FAILED")!
      expect(approved.status).toBe("CANCELED")
      expect(square.calls).not.toContain("payOrder")
      expect(await container.resolve(Modules.ORDER).listOrders({})).toHaveLength(0)
      // The cart is free for a new attempt.
      const retry = (await checkout({ cart_id: c.id, tenders: [{ type: "card", source_id: "cnon:card-nonce-ok" }], idempotency_key: key("retry") })).data.checkout
      expect(retry.status).toBe("completed")
    })

    it("refunds Square's payments when Medusa cannot create the order, and finishes a paid checkout a crashed worker left behind", async () => {
      const ports = posMedusaPorts(container)
      const failing: PosMedusaPorts = { ...ports, completeCart: async () => Promise.reject(new Error("order module down")) }
      const c = await cart()
      const created = await api.post("/admin/square-pos/checkouts", { square_location_id: LOC, cart_id: c.id, tenders: [{ type: "mobile_payments_sdk" }], idempotency_key: key("dev") }, manager)
      const id = created.data.checkout.id
      // The device pays the Square order, then Medusa fails while creating the order: the payment is refunded.
      const orderId = created.data.checkout.square_order_id as string
      const paid = await square.createPayment(MERCHANT, { idempotency_key: "device-1", source_id: "cnon:card-nonce-ok", amount_money: { amount: 5000, currency: "USD" }, order_id: orderId, location_id: LOC, autocomplete: true })
      const order = square.posOrders.get(orderId)!
      order.state = "COMPLETED"
      order.tenders = [{ id: "T1", payment_id: paid.id }]
      const userId = JSON.parse(Buffer.from(manager.headers.authorization!.split(".")[1]!, "base64url").toString()).actor_id as string
      const failed = await verifyCheckout({ db: db(), api: square, medusa: failing }, userId, id, paid.id)
      expect(failed).toMatchObject({ status: "failed", failure_code: "order_failed", refunded: { amount: 5000 } })
      expect(square.calls).toContain(`refund:${paid.id}:5000`)
      expect(await container.resolve(Modules.ORDER).listOrders({})).toHaveLength(0)

      // A worker that died after Square was paid but before Medusa's order: the recovery job completes it, once.
      const c2 = await cart()
      const sale = (await checkout({ cart_id: c2.id, tenders: [{ type: "card", source_id: "cnon:card-nonce-ok" }], idempotency_key: key("crash") })).data.checkout
      await db().query(`UPDATE square_pos_checkout SET status = 'paid', medusa_order_id = NULL WHERE id = $1`, [sale.id])
      const recovered = await recoverCheckouts({ db: db(), api: square, medusa: ports })
      expect(recovered.completed).toBe(1)
      const [row] = await rows<{ status: string; medusa_order_id: string }>(`SELECT status, medusa_order_id FROM square_pos_checkout WHERE id = $1`, [sale.id])
      // Completing a completed cart answers its existing order: still one order for that cart.
      expect(row).toEqual({ status: "completed", medusa_order_id: sale.medusa_order_id })
      expect(await container.resolve(Modules.ORDER).listOrders({})).toHaveLength(1)
      expect((await advanceCheckout({ db: db(), api: square, medusa: ports }, sale.id)).status).toBe("completed")
    })

    it("waits for a Terminal checkout, verifies it at Square, and refunds in parts across payments", async () => {
      const c = await cart()
      const pending = (await checkout({ cart_id: c.id, tenders: [{ type: "terminal", device_id: "DEV1" }], idempotency_key: key("term") })).data.checkout
      expect(pending.status).toBe("awaiting_payment")
      expect((await api.post(`/admin/square-pos/checkouts/${pending.id}/verify`, {}, manager)).data.checkout.status).toBe("awaiting_payment")
      square.completeTerminal(pending.terminal_checkout_id)
      const sale = (await api.post(`/admin/square-pos/checkouts/${pending.id}/verify`, {}, manager)).data.checkout
      expect(sale.status).toBe("completed")

      const refundKey = key("refund")
      const first = (await api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { amount_minor: 1500, reason: "Chipped", idempotency_key: refundKey }, manager)).data
      expect(first.checkout).toMatchObject({ status: "partially_refunded", refunded: { amount: 1500 } })
      const again = (await api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { amount_minor: 1500, reason: "Chipped", idempotency_key: refundKey }, manager)).data
      expect(again.refunds.map((r: { id: string }) => r.id)).toEqual(first.refunds.map((r: { id: string }) => r.id))
      expect(square.calls.filter((c) => c.startsWith("refund:"))).toHaveLength(1)
      expect((await refused(api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { amount_minor: 4000, reason: "Too much", idempotency_key: key("over") }, manager))).status).toBe(400)
      const rest = (await api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { reason: "Returned", idempotency_key: key("rest") }, manager)).data
      expect(rest.checkout).toMatchObject({ status: "refunded", refunded: { amount: 5000 } })

      // Medusa's order shows both refunds; the dashboard refund route is closed for this payment.
      const order = (await api.get(`/admin/orders/${sale.medusa_order_id}?fields=*payment_collections.payments.refunds`, manager)).data.order
      const payment = order.payment_collections[0].payments[0]
      expect(payment.refunds.map((r: { amount: number }) => Number(r.amount)).sort()).toEqual([15, 35])
      expect((await refused(api.post(`/admin/payments/${payment.id}/refund`, { amount: 1 }, manager))).status).toBe(400)
    })

    it("sends an inventory write once even when its worker dies mid-send or many workers race", async () => {
      await api.post(`/admin/square-sync/bindings/${binding}/variations`, { square_item_id: "ITEM1", square_variation_id: "VCANDLE", square_version: "1", variant_id: variant }, manager)
      // Many deliveries of the same order lines, from parallel subscribers.
      const lines = [1, 2, 3].map((n) => ({ lineId: `line-${n}`, inventoryItemId: item, stockLocationId: seeded.stockLocationId, quantity: n }))
      const enqueued = await Promise.all(Array.from({ length: 6 }, () => enqueueSale(db(), { orderId: "order_race", lines })))
      expect(enqueued.reduce((s, r) => s + r.enqueued, 0)).toBe(3)
      expect(enqueued.reduce((s, r) => s + r.duplicate, 0)).toBe(15)

      // The first worker's connection dies while Square is being called: its claim rolls back.
      const knex = container.resolve("__pg_connection__") as { raw(sql: string, b?: unknown[]): Promise<unknown> }
      let killed = false
      square.beforeWrite = async () => {
        if (killed) return
        killed = true
        await knex.raw(
          `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid() AND state = 'idle in transaction'`
        )
        throw new Error("connection terminated")
      }
      await dispatchOutbox(db(), square).catch(() => undefined)
      square.beforeWrite = undefined
      const runs = await Promise.all([1, 2, 3, 4].map(() => dispatchOutbox(db(), square)))
      expect(runs.reduce((s, r) => s + r.sent, 0)).toBe(3)
      const sentKeys = new Set(square.writes.map((w) => w.key))
      expect(sentKeys.size).toBe(3)
      expect(await rows(`SELECT status, count(*)::int AS n FROM square_outbox WHERE binding_id = $1 GROUP BY status`, [binding])).toEqual([{ status: "sent", n: 3 }])
      expect((await stocked())?.stocked_quantity).toBe(20)
    })

    const indexedCatalog = testIndexedCatalog ? it : it.skip
    indexedCatalog("checks both real Meilisearch indexes over HTTP", async () => {
      const pub = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
      expect((await api.get("/store/catalog-search", pub)).data.mode).toBe("meilisearch")
      // Creating Jest's database snapshot can interrupt the startup seed.
      // Rebuild against the current fixture rather than relying on a timed wait.
      const search = container.resolve<SearchTypes.ISearchModuleService>(Modules.SEARCH)
      await search.reindex()
      const healthPath = "/admin/catalog-search/health"
      expect((await refused(api.get(healthPath, pub))).status).toBe(401)
      const health = await api.get(healthPath, manager)
      expect(health.data).toEqual({ mode: "meilisearch", storefront: "responding", pos: "responding" })
      const publicResults = (await api.post("/store/catalog-search", { q: "Lumen candle" }, pub)).data
      expect(publicResults).toMatchObject({ mode: "meilisearch", ids: [expect.stringMatching(/^prod_/)] })
      const staffResults = (await api.get(`/admin/square-pos/catalog?square_location_id=${LOC}&q=Lumen%20candle`, manager)).data
      expect(staffResults.variants).toEqual([expect.objectContaining({ variant_id: variant, sku: "POS-CANDLE", available_quantity: 20 })])
      expect(publicResults.ids[0]).toBe(staffResults.variants[0].product_id)
      const outsider = await adminSession(container, "search-outsider@atelier.test")
      expect((await refused(api.get(`/admin/square-pos/catalog?square_location_id=${LOC}&q=Lumen`, outsider))).status).toBe(404)
      const generic = (await api.get("/admin/search?entity[]=starters_staff_variants&q=Lumen", manager)).data
      expect(JSON.stringify(generic)).not.toContain(variant)
      expect((await api.get(`/admin/square-pos/catalog?square_location_id=${LOC}&code=POS-CANDLE`, manager)).data.variants).toHaveLength(1)

      // A product-only rename must refresh the child documents without an
      // explicit variant update or a full index rebuild.
      const renamedTitle = "Saffron lantern"
      const renamedQuery = encodeURIComponent(renamedTitle)
      const locationQuery = `/admin/square-pos/catalog?square_location_id=${LOC}&q=${renamedQuery}`
      const staffIndexQuery = (q: string) => search.search({
        entity: "starters_staff_variants",
        fields: ["id", "product_title"],
        filters: { id: variant, sales_channel_ids: seeded.salesChannels.web, q },
        pagination: { skip: 0, take: 1 },
      })
      expect((await staffIndexQuery("Lumen candle")).hits).toEqual([expect.objectContaining({ id: variant })])
      await api.post(`/admin/products/${publicResults.ids[0]}`, { title: renamedTitle }, manager)
      const renameDeadline = Date.now() + 30_000
      let staffHits = (await staffIndexQuery(renamedTitle)).hits
      while (!staffHits.some((hit) => hit.id === variant) && Date.now() < renameDeadline) {
        await delay(200)
        staffHits = (await staffIndexQuery(renamedTitle)).hits
      }
      expect(staffHits).toEqual([expect.objectContaining({ id: variant, document: expect.objectContaining({ product_title: renamedTitle }) })])
      expect((await staffIndexQuery("Lumen candle")).hits).toEqual([])
      expect((await api.get(locationQuery, manager)).data.variants).toEqual([
        expect.objectContaining({ variant_id: variant, product_title: renamedTitle, available_quantity: 20 }),
      ])
      expect((await refused(api.get(locationQuery, outsider))).status).toBe(404)

      // Mutate through real Admin endpoints only after the baseline seed. The
      // rest of this test must not call reindex: it proves event delivery, not
      // just seed visibility. Check the index itself so the live Store route's
      // fresh graph filter cannot mask a document left behind after removal.
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const createdTitle = "Cordovan ottoman"
      const updatedTitle = "Marquetry credenza"
      const created = (await api.post("/admin/products", {
        title: createdTitle,
        handle: "catalog-search-lifecycle-fixture",
        status: "published",
        shipping_profile_id: profile!.id,
        options: [{ title: "Size", values: ["One"] }],
        variants: [{ title: "One", sku: "CATALOG-SEARCH-LIFECYCLE", manage_inventory: false, options: { Size: "One" }, prices: [{ currency_code: "usd", amount: 52 }] }],
        sales_channels: [{ id: seeded.salesChannels.web }],
      }, manager)).data.product as { id: string }
      expect(created.id).toMatch(/^prod_/)
      const productPath = `/admin/products/${created.id}`

      async function expectIndexed(stage: string, present: boolean, title?: string) {
        const until = Date.now() + 30_000
        let ids: string[] = []
        do {
          const result = await search.search({
            entity: "starters_catalog",
            fields: ["id"],
            filters: { id: created.id, ...(title ? { q: title } : {}) },
            pagination: { skip: 0, take: 1 },
          })
          ids = result.hits.map(({ id }) => id)
          if (ids.includes(created.id) === present) return
          await delay(200)
        } while (Date.now() < until)
        throw new Error(`Catalog index did not reach ${stage} for ${created.id}; received IDs: ${ids.join(", ")}`)
      }

      await expectIndexed("created", true, createdTitle)
      await api.post(productPath, { title: updatedTitle }, manager)
      await expectIndexed("renamed", true, updatedTitle)
      await expectIndexed("old title removed", false, createdTitle)
      expect((await api.post("/store/catalog-search", { q: updatedTitle }, pub)).data.ids).toContain(created.id)

      await api.post(productPath, { status: "draft" }, manager)
      await expectIndexed("unpublished", false)
      expect((await api.post("/store/catalog-search", { q: updatedTitle }, pub)).data.ids).not.toContain(created.id)

      await api.post(productPath, { status: "published" }, manager)
      await expectIndexed("republished", true, updatedTitle)
      await api.delete(productPath, manager)
      await expectIndexed("deleted", false)
      expect((await api.post("/store/catalog-search", { q: updatedTitle }, pub)).data.ids).not.toContain(created.id)
    })

    it("lists catalog, devices, gift card balance and capabilities for the location", async () => {
      const catalog = (await api.get(`/admin/square-pos/catalog?square_location_id=${LOC}&code=POS-CANDLE`, manager)).data
      expect(catalog.variants).toEqual([expect.objectContaining({ variant_id: variant, sku: "POS-CANDLE", price: { amount: 2500, currency: "USD" }, available_quantity: 20 })])
      expect((await api.get(`/admin/square-pos/devices?square_location_id=${LOC}`, manager)).data.devices[0].id).toBe("DEV1")
      const card = (await api.post("/admin/square-pos/gift-cards/lookup", { square_location_id: LOC, gan: "7783320000000000" }, manager)).data
      expect(card).toEqual({ gift_card_id: "GC1", state: "ACTIVE", balance: { amount: 2500, currency: "USD" }, gan_last_4: "0000" })
      const caps = (await api.get(`/admin/square-pos/capabilities?square_location_id=${LOC}`, manager)).data
      // No token broker in this suite, so no granted scopes: everything that needs one is off, with the reason.
      expect(caps.capabilities.find((c: { name: string }) => c.name === "payments_card")).toMatchObject({ enabled: false, reason: "missing_scopes" })
      expect(caps.capabilities.find((c: { name: string }) => c.name === "register_sessions")).toMatchObject({ enabled: true })
      expect(caps.web_payments).toBeNull()
    })

    it("issues the Mobile Payments SDK credential only to a cashier or manager with a register open at the location", async () => {
      const issued: string[] = []
      const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString()
      const broker: TokenBroker = {
        token: async () => { throw new Error("not used") },
        grantedScopes: async () => [],
        deviceToken: async (merchantId) => { issued.push(merchantId); return { accessToken: "device-token-not-real", expiresAt } },
      }
      container.register(SQUARE_TOKEN_BROKER, asValue(broker))
      try {
        const ask = (headers: Headers, location = LOC) => api.post("/admin/square-pos/devices/mobile-credential", { square_location_id: location }, headers)
        const cashier = await adminSession(container, "till@atelier.test")
        await setRole(cashier, "cashier")
        const viewer = await adminSession(container, "reports@atelier.test")
        await setRole(viewer, "viewer")
        const outsider = await adminSession(container, "stranger@atelier.test")

        // No register open yet: refused before Payload is asked.
        const closed = await refused(ask(cashier))
        expect([closed.status, closed.data.code]).toEqual([409, "register_closed"])
        expect((await refused(ask(viewer))).status).toBe(403)
        expect((await refused(ask(outsider))).status).toBe(404)
        expect((await refused(ask(manager, "LFOREIGN"))).status).toBe(404)
        expect((await refused(api.post("/admin/square-pos/devices/mobile-credential", { square_location_id: LOC, extra: 1 }, cashier))).status).toBe(400)
        expect(issued).toEqual([])

        const opened = (await api.post("/admin/square-pos/registers/front-1/open", { square_location_id: LOC, opening_float_minor: 0, idempotency_key: key("rg") }, cashier)).data.session
        for (const staff of [cashier, manager]) {
          // The test client is axios, whose response also carries the headers.
          const response = (await ask(staff)) as { status: number; data: unknown; headers: Record<string, string> }
          expect(response.status).toBe(200)
          expect(response.headers["cache-control"]).toBe("no-store")
          expect(response.data).toEqual({ access_token: "device-token-not-real", location_id: LOC, expires_at: expiresAt })
        }
        expect((await refused(ask(viewer))).status).toBe(403)
        expect((await refused(ask(outsider))).status).toBe(404)
        expect(issued).toEqual([MERCHANT, MERCHANT])
        const audits = await rows<{ action: string; detail: unknown }>(`SELECT action, detail FROM square_audit_event WHERE action = 'pos.mobile_credential.issued'`)
        expect(audits).toHaveLength(2)
        expect(JSON.stringify(audits)).not.toContain("device-token-not-real")

        await api.post(`/admin/square-pos/register-sessions/${opened.id}/close`, { counted_cash_minor: 0 }, cashier)
        expect((await refused(ask(cashier))).status).toBe(409)
        expect(issued).toHaveLength(2)
      } finally {
        container.register(SQUARE_TOKEN_BROKER, asValue(undefined))
      }
    })
  },
})
