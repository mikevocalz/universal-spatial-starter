// Square Terminal additions to the point of sale, against a real Medusa on a
// throwaway Postgres database, with Square replaced by the recorded double in
// ../square-fake.ts: Terminal pairing codes, terminal.checkout.updated and
// terminal.refund.updated through the signed sync webhook inbox, the job that
// re-reads Terminal checkouts and refunds a webhook missed, and Interac
// refunds on a Terminal. These are mocked-Square, real-Postgres results; the
// Square Sandbox runs are in square-sandbox.spec.ts, and no hardware is involved.
import { asValue } from "@medusajs/framework/awilix"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { runSquareSync } from "../../src/jobs/process-square-sync"
import { processInbox } from "../../src/modules/square-sync/engine"
import { signSquarePayload } from "../../src/modules/square-sync/signature"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { medusaPorts, SQUARE_SYNC_API, squareSyncDb } from "../../src/square-sync"
import { adminSession, refused, type Api, type Headers } from "../helpers"
import { FakeSquare } from "../square-fake"

jest.setTimeout(300 * 1000)

const WEBHOOK_URL = "https://commerce.example.test/hooks/square-sync"
const WEBHOOK_KEY = "local-test-signature-key"
process.env.SQUARE_SYNC_WEBHOOK_URL = WEBHOOK_URL
process.env.SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY = WEBHOOK_KEY

const MERCHANT = "MLTERM1"
const LOC = "LSTORE"
const key = (label: string) => `${label}-${Math.random().toString(36).slice(2, 12)}`

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api: Api = rawApi
    let container: MedusaContainer
    let seeded: SeedResult
    let manager: Headers
    let square: FakeSquare
    let variant: string

    const db = () => squareSyncDb(container)
    const rows = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => db().query<T>(sql, params)
    let sequence = 0
    function deliver(type: string, object: Record<string, unknown>) {
      const body = JSON.stringify({ merchant_id: MERCHANT, type, event_id: `evt-term-${++sequence}`, created_at: new Date().toISOString(), data: { type: type.split(".")[1], id: "x", object } })
      return api.post("/hooks/square-sync", body, { headers: { "content-type": "application/json", "x-square-hmacsha256-signature": signSquarePayload(body, WEBHOOK_URL, WEBHOOK_KEY) } })
    }
    async function terminalSale() {
      const created = (await api.post("/admin/square-pos/carts", { square_location_id: LOC }, manager)).data.cart
      const c = (await api.post(`/admin/square-pos/carts/${created.id}/lines`, { variant_id: variant, quantity: 2 }, manager)).data.cart
      return (await api.post("/admin/square-pos/checkouts", { square_location_id: LOC, cart_id: c.id, tenders: [{ type: "terminal", device_id: "DEV1" }], idempotency_key: key("term") }, manager)).data
        .checkout
    }
    const status = async (id: string) => (await api.get(`/admin/square-pos/checkouts/${id}`, manager)).data.checkout
    // The job re-reads rows idle for 30 s; tests age them instead of waiting.
    const age = (table: "square_pos_checkout" | "square_pos_refund", id: string) => rows(`UPDATE ${table} SET updated_at = now() - interval '1 minute' WHERE id = $1`, [id])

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
            title: "Terminal vase",
            handle: "terminal-vase",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Size", values: ["One"] }],
            variants: [{ title: "One", sku: "POS-VASE", manage_inventory: true, options: { Size: "One" }, prices: [{ currency_code: "usd", amount: 25 }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          manager
        )
      ).data.product
      variant = product.variants[0].id
      const item = (await api.get(`/admin/products/${product.id}/variants/${variant}?fields=*inventory_items`, manager)).data.variant.inventory_items[0].inventory_item_id
      await api.post(`/admin/inventory-items/${item}/location-levels`, { location_id: seeded.stockLocationId, stocked_quantity: 20 }, manager)
      const binding = (await api.post("/admin/square-sync", { organization_id: "org_term", merchant_id: MERCHANT }, manager)).data.binding.id
      await api.post(
        `/admin/square-sync/bindings/${binding}/locations`,
        { locations: [{ square_location_id: LOC, stock_location_id: seeded.stockLocationId, inventory_direction: "none", region_id: seeded.regionId, sales_channel_id: seeded.salesChannels.web }] },
        manager
      )
    })

    it("creates a pairing code once per key, answers the code only on creation, and refuses staff without manage_staff", async () => {
      const body = { square_location_id: LOC, name: "Front counter", idempotency_key: key("pair") }
      const created = await api.post("/admin/square-pos/devices/codes", body, manager)
      expect(created.status).toBe(201)
      expect(created.data.device_code).toMatchObject({ code: "EMXBKP", status: "UNPAIRED", name: "Front counter" })
      const again = await api.post("/admin/square-pos/devices/codes", body, manager)
      expect(again.data.device_code.id).toBe(created.data.device_code.id)
      expect(square.calls.filter((c) => c.startsWith("deviceCode:"))).toHaveLength(1)
      const list = (await api.get(`/admin/square-pos/devices/codes?square_location_id=${LOC}`, manager)).data.device_codes
      expect(list).toEqual([{ id: created.data.device_code.id, name: "Front counter", status: "UNPAIRED", device_id: null, pair_by: null }])
      expect(JSON.stringify(list)).not.toContain("EMXBKP")

      const cashier = await adminSession(container, "cashier@atelier.test")
      const cashierId = JSON.parse(Buffer.from(cashier.headers.authorization!.split(".")[1]!, "base64url").toString()).actor_id as string
      await rows(`INSERT INTO square_pos_staff (id, organization_id, user_id, role) VALUES ('sqstaff_cashier', 'org_term', $1, 'cashier')`, [cashierId])
      expect((await refused(api.post("/admin/square-pos/devices/codes", { ...body, idempotency_key: key("pair") }, cashier))).status).toBe(403)
      expect((await refused(api.get(`/admin/square-pos/devices/codes?square_location_id=${LOC}`, cashier))).status).toBe(403)
    })

    it("settles a Terminal sale from a signed terminal.checkout.updated only after reading it back from Square", async () => {
      const pending = await terminalSale()
      expect(pending.status).toBe("awaiting_payment")
      const tc = pending.terminal_checkout_id as string

      // A forged COMPLETED body changes nothing: Square still says PENDING.
      expect((await deliver("terminal.checkout.updated", { checkout: { id: tc, status: "COMPLETED", updated_at: new Date().toISOString() } })).data.duplicate).toBe(false)
      await runSquareSync(container)
      expect((await status(pending.id)).status).toBe("awaiting_payment")

      square.completeTerminal(tc)
      await deliver("terminal.checkout.updated", { checkout: { id: tc, status: "COMPLETED", updated_at: new Date().toISOString() } })
      const run = await runSquareSync(container)
      expect(run.inbox.processed).toBeGreaterThanOrEqual(1)
      const sale = await status(pending.id)
      expect(sale).toMatchObject({ status: "completed", medusa_order_id: expect.any(String) })
      expect(sale.payments).toHaveLength(1)

      const users = container.resolve(Modules.USER)
      const [cashier] = await users.listUsers({ email: "manager@atelier.test" })
      await users.updateUsers({ id: cashier!.id, first_name: "Avery", last_name: "Lee" })
      const path = "/admin/order-salespeople?" + new URLSearchParams({ ids: `${sale.medusa_order_id},order_notrequested` })
      expect((await refused(api.get(path))).status).toBe(401)
      const secret = (await api.post("/admin/api-keys", { title: "CRM test", type: "secret" }, manager)).data.api_key
      const list = (await api.get(path, { headers: { authorization: `Basic ${secret.token}` } })).data
      expect(list).toEqual({ salespeople: [{ order_id: sale.medusa_order_id, name: "Avery Lee" }] })

      // Replaying the same event is a no-op.
      const [event] = await rows<{ id: string }>(`SELECT id FROM square_inbox_event WHERE event_type = 'terminal.checkout.updated' ORDER BY created_at DESC LIMIT 1`)
      await rows(`UPDATE square_inbox_event SET status = 'pending', attempts = 0 WHERE id = $1`, [event!.id])
      await runSquareSync(container)
      const [again] = await rows<{ status_reason: string }>(`SELECT status_reason FROM square_inbox_event WHERE id = $1`, [event!.id])
      expect(again!.status_reason).toBe("already_settled")
      expect((await rows(`SELECT id FROM "order" WHERE id = $1`, [sale.medusa_order_id])).length).toBe(1)
    })

    it("without a Square client the webhook is recorded and the job settles the sale later", async () => {
      const pending = await terminalSale()
      square.completeTerminal(pending.terminal_checkout_id)
      await deliver("terminal.checkout.updated", { checkout: { id: pending.terminal_checkout_id, status: "COMPLETED", updated_at: new Date().toISOString() } })
      await processInbox(db(), medusaPorts(container), { pos: null })
      const [event] = await rows<{ status: string; status_reason: string }>(`SELECT status, status_reason FROM square_inbox_event WHERE event_type = 'terminal.checkout.updated'`)
      expect(event).toEqual({ status: "processed", status_reason: "verification_deferred" })
      expect((await status(pending.id)).status).toBe("awaiting_payment")
      await age("square_pos_checkout", pending.id)
      const run = await runSquareSync(container)
      expect(run).toMatchObject({ terminal: { checkouts: 1, failed: 0 } })
      expect((await status(pending.id)).status).toBe("completed")
    })

    it("the job recovers a Terminal checkout whose webhook never came, and records a timeout", async () => {
      const lost = await terminalSale()
      square.completeTerminal(lost.terminal_checkout_id)
      await age("square_pos_checkout", lost.id)
      await runSquareSync(container)
      expect((await status(lost.id)).status).toBe("completed")

      const timedOut = await terminalSale()
      square.cancelTerminalAs(timedOut.terminal_checkout_id, "TIMED_OUT")
      await age("square_pos_checkout", timedOut.id)
      await runSquareSync(container)
      expect(await status(timedOut.id)).toMatchObject({ status: "canceled", failure_code: "terminal_timed_out", medusa_order_id: null })
    })

    it("an unknown Terminal checkout id is ignored", async () => {
      await deliver("terminal.checkout.updated", { checkout: { id: "TC-NOT-OURS", status: "COMPLETED", updated_at: new Date().toISOString() } })
      await runSquareSync(container)
      const [event] = await rows<{ status: string; status_reason: string }>(`SELECT status, status_reason FROM square_inbox_event WHERE event_type = 'terminal.checkout.updated'`)
      expect(event).toEqual({ status: "ignored", status_reason: "unknown_terminal_checkout" })
    })

    it("Interac refunds go to the Terminal, count only when completed, and give the amount back when canceled", async () => {
      const pending = await terminalSale()
      square.completeTerminal(pending.terminal_checkout_id)
      const sale = (await api.post(`/admin/square-pos/checkouts/${pending.id}/verify`, {}, manager)).data.checkout
      expect(sale.status).toBe("completed")

      // USD: Square supports Terminal refunds for Interac (CAD) only, so the route refuses before calling Square.
      const usd = await refused(api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { amount_minor: 1000, reason: "Chipped", idempotency_key: key("rf"), device_id: "DEV1" }, manager))
      expect(usd).toMatchObject({ status: 400, data: { code: "invalid_input" } })
      expect(square.calls.filter((c) => c.startsWith("terminalRefund:"))).toHaveLength(0)

      // The store seed is USD only; the sale is relabelled CAD here to exercise the Interac path.
      await rows(`UPDATE square_pos_checkout SET currency = 'CAD' WHERE id = $1`, [sale.id])
      const first = (await api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { amount_minor: 1000, reason: "Chipped", idempotency_key: key("rf"), device_id: "DEV1" }, manager)).data
      expect(first.refunds[0]).toMatchObject({ status: "pending", terminal_refund_id: expect.any(String), square_refund_id: null })
      const terminalRefundId = first.refunds[0].terminal_refund_id as string

      // The buyer completes it; the signed webhook records it, and the job puts it on the Medusa order once.
      square.finishTerminalRefund(terminalRefundId, "COMPLETED")
      await deliver("terminal.refund.updated", { refund: { id: terminalRefundId, status: "COMPLETED", updated_at: new Date().toISOString() } })
      await runSquareSync(container)
      await runSquareSync(container)
      const [done] = await rows<{ status: string; square_refund_id: string; medusa_recorded: boolean }>(
        `SELECT status, square_refund_id, medusa_recorded FROM square_pos_refund WHERE terminal_refund_id = $1`,
        [terminalRefundId]
      )
      expect(done).toEqual({ status: "completed", square_refund_id: `REF-${terminalRefundId}`, medusa_recorded: true })
      const order = (await api.get(`/admin/orders/${sale.medusa_order_id}?fields=*payment_collections.payments.refunds`, manager)).data.order
      expect(order.payment_collections[0].payments[0].refunds.map((r: { amount: number }) => Number(r.amount))).toEqual([10])

      // A second one the buyer walks away from: no webhook, the job finds it canceled and the amount is refundable again.
      const second = (await api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { amount_minor: 500, reason: "Scratch", idempotency_key: key("rf"), device_id: "DEV1" }, manager)).data
      const secondId = second.refunds[0].terminal_refund_id as string
      expect(second.checkout.refunded.amount).toBe(1500)
      square.finishTerminalRefund(secondId, "CANCELED")
      await age("square_pos_refund", second.refunds[0].id)
      await runSquareSync(container)
      const after = await status(sale.id)
      expect(after).toMatchObject({ status: "partially_refunded", refunded: { amount: 1000 } })
      const [canceled] = await rows<{ status: string; medusa_recorded: boolean }>(`SELECT status, medusa_recorded FROM square_pos_refund WHERE terminal_refund_id = $1`, [secondId])
      expect(canceled).toEqual({ status: "failed", medusa_recorded: false })
    })
  },
})
