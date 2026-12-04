// The point of sale and the sync against the real Square Sandbox: a real
// Medusa on a throwaway Postgres database, and Square's Sandbox API with the
// Sandbox seller's own access token. It runs only when
// SQUARE_SANDBOX_ACCESS_TOKEN and SQUARE_SANDBOX_LOCATION_ID are set;
// scripts/square-sandbox.mjs reads them from the macOS Keychain (service
// `square-sandbox`) and runs this file. Every write goes to the Sandbox test
// seller only: the client refuses any base URL but the Sandbox's.
//
// With SQUARE_ACCESS_TOKEN_URL, SQUARE_SERVICE_SECRET, SQUARE_SANDBOX_ORGANIZATION_ID
// and SQUARE_SANDBOX_MERCHANT_ID also set, the suite takes the merchant's
// OAuth token from Payload's Square host instead (the production path,
// src/square-sync.ts createTokenBroker), for a seller connected through the
// real OAuth flow.
//
// It proves what the recorded double cannot: that Square's Sandbox accepts
// the orders, delayed-capture payments, PayOrder split tenders, cash
// payments, gift card and declined test sources, refunds, catalog upserts
// and inventory adjustments exactly as src/modules/square-sync builds them,
// and that Square's totals equal Medusa's. Without the token route it does
// not prove OAuth (the token is then the seller's personal Sandbox token).
// Terminal checkouts run against Square's simulated Sandbox test devices,
// which is Sandbox evidence, not hardware evidence. It never proves hardware.
import { asValue } from "@medusajs/framework/awilix"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { runSquareSync } from "../../src/jobs/process-square-sync"
import { createSquareApi, type SquareApi } from "../../src/modules/square-sync/api"
import { dispatchOutbox, enqueueSale } from "../../src/modules/square-sync/engine"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { createTokenBroker, SQUARE_SYNC_API, SQUARE_TOKEN_BROKER, squareSyncDb, squareTokenRouteConfig } from "../../src/square-sync"
import { adminSession, refused, type Api, type Headers } from "../helpers"

jest.setTimeout(600 * 1000)

const TOKEN = process.env.SQUARE_SANDBOX_ACCESS_TOKEN
const LOC = process.env.SQUARE_SANDBOX_LOCATION_ID
const ROUTE = squareTokenRouteConfig()
const ORGANIZATION = process.env.SQUARE_SANDBOX_ORGANIZATION_ID
const OAUTH_MERCHANT = process.env.SQUARE_SANDBOX_MERCHANT_ID
// Through Payload's token route when it is configured, else the seller's own Sandbox token.
const viaOAuth = Boolean(ROUTE && ORGANIZATION && OAUTH_MERCHANT)
const sandbox = Boolean(LOC && (TOKEN || viaOAuth))
const key = (label: string) => `${label}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

if (!sandbox) {
  describe("Square Sandbox", () => {
    it.skip("needs SQUARE_SANDBOX_ACCESS_TOKEN and SQUARE_SANDBOX_LOCATION_ID (run scripts/square-sandbox.mjs)", () => undefined)
  })
} else {
  medusaIntegrationTestRunner({
    env: {},
    testSuite: ({ api: rawApi, getContainer }) => {
      const api = rawApi as unknown as Api
      let container: MedusaContainer
      let seeded: SeedResult
      let manager: Headers
      let square: SquareApi
      let binding: string
      let variant: string
      let merchantId: string

      async function cart(quantity = 1): Promise<{ id: string; total: { amount: number } }> {
        const created = (await api.post("/admin/square-pos/carts", { square_location_id: LOC }, manager)).data.cart
        return (await api.post(`/admin/square-pos/carts/${created.id}/lines`, { variant_id: variant, quantity }, manager)).data.cart
      }
      const checkout = (body: Record<string, unknown>) => api.post("/admin/square-pos/checkouts", { square_location_id: LOC, ...body }, manager)

      beforeAll(async () => {
        if (viaOAuth) {
          merchantId = OAUTH_MERCHANT!
          return
        }
        square = createSquareApi({ getAccessToken: async () => TOKEN! })
        const response = await fetch("https://connect.squareupsandbox.com/v2/merchants/me", {
          headers: { authorization: `Bearer ${TOKEN}`, "square-version": "2026-11-18" },
        })
        merchantId = ((await response.json()) as { merchant: { id: string } }).merchant.id
      })

      beforeEach(async () => {
        container = getContainer()
        seeded = await seedStore(container)
        manager = await adminSession(container, "sandbox-manager@atelier.test")
        if (viaOAuth) {
          const broker = createTokenBroker(squareSyncDb(container), ROUTE!)
          container.register(SQUARE_TOKEN_BROKER, asValue(broker))
          square = createSquareApi({ getAccessToken: (merchant, scopes) => broker.token(merchant, scopes) })
        }
        container.register(SQUARE_SYNC_API, asValue(square))
        const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
        const product = (
          await api.post(
            "/admin/products",
            {
              title: `Sandbox candle ${Date.now()}`,
              handle: `sandbox-candle-${Date.now()}`,
              status: "published",
              shipping_profile_id: profile!.id,
              options: [{ title: "Size", values: ["One"] }],
              variants: [{ title: "One", sku: `SBX-${Date.now()}`, manage_inventory: true, options: { Size: "One" }, prices: [{ currency_code: "usd", amount: 12.5 }] }],
              sales_channels: [{ id: seeded.salesChannels.web }],
            },
            manager
          )
        ).data.product
        variant = product.variants[0].id
        const item = (await api.get(`/admin/products/${product.id}/variants/${variant}?fields=*inventory_items`, manager)).data.variant.inventory_items[0].inventory_item_id
        await api.post(`/admin/inventory-items/${item}/location-levels`, { location_id: seeded.stockLocationId, stocked_quantity: 50 }, manager)
        binding = (await api.post("/admin/square-sync", { organization_id: ORGANIZATION ?? "org_sandbox", merchant_id: merchantId }, manager)).data.binding.id
        await api.post(
          `/admin/square-sync/bindings/${binding}/locations`,
          { locations: [{ square_location_id: LOC, stock_location_id: seeded.stockLocationId, inventory_direction: "none", region_id: seeded.regionId, sales_channel_id: seeded.salesChannels.web }] },
          manager
        )
      })

      it("takes a Sandbox card payment for a Medusa cart and creates one Medusa order with Square's matching total", async () => {
        const c = await cart(2)
        const body = { cart_id: c.id, tenders: [{ type: "card", source_id: "cnon:card-nonce-ok" }], idempotency_key: key("sbx-card") }
        const sale = (await checkout(body)).data.checkout
        expect(sale.status).toBe("completed")
        expect(sale.total.amount).toBe(c.total.amount)
        const order = await square.getOrder(merchantId, sale.square_order_id)
        expect(order.state).toBe("COMPLETED")
        expect(order.total_money).toEqual({ amount: c.total.amount, currency: "USD" })
        const payment = await square.getPayment(merchantId, sale.payments[0].square_payment_id)
        expect(payment).toMatchObject({ order_id: sale.square_order_id, location_id: LOC, amount_money: { amount: c.total.amount, currency: "USD" } })
        // A retry with the same key answers the same sale: Square's idempotency keys hold the payment to one.
        expect((await checkout(body)).data.checkout.payments[0].square_payment_id).toBe(sale.payments[0].square_payment_id)
        expect(await container.resolve(Modules.ORDER).listOrders({})).toHaveLength(1)

        const refund = (await api.post(`/admin/square-pos/checkouts/${sale.id}/refunds`, { amount_minor: 500, reason: "Sandbox partial refund", idempotency_key: key("sbx-rf") }, manager)).data
        expect(refund.refunds[0].square_refund_id).toBeTruthy()
        expect(["PENDING", "COMPLETED"]).toContain((await square.getRefund(merchantId, refund.refunds[0].square_refund_id)).status)
        expect(refund.checkout).toMatchObject({ status: "partially_refunded", refunded: { amount: 500 } })
      })

      it("splits card and cash on one Sandbox order with PayOrder, and records the drawer", async () => {
        await api.post("/admin/square-pos/registers/sbx-1/open", { square_location_id: LOC, opening_float_minor: 2000, idempotency_key: key("sbx-open") }, manager)
        const c = await cart(2)
        const half = Math.floor(c.total.amount / 2)
        const sale = (
          await checkout({
            cart_id: c.id,
            register_id: "sbx-1",
            tenders: [
              { type: "card", source_id: "cnon:card-nonce-ok", amount_minor: half },
              { type: "cash", amount_minor: c.total.amount - half, amount_tendered_minor: c.total.amount - half + 300 },
            ],
            idempotency_key: key("sbx-split"),
          })
        ).data.checkout
        expect(sale.status).toBe("completed")
        const order = await square.getOrder(merchantId, sale.square_order_id)
        expect(order.tenders?.map((t) => t.payment_id).sort()).toEqual(sale.payments.map((p: { square_payment_id: string }) => p.square_payment_id).sort())
        expect(sale.payments[1].change_due).toEqual({ amount: 300, currency: "USD" })
        const current = (await api.get(`/admin/square-pos/registers/sbx-1/current?square_location_id=${LOC}`, manager)).data.session
        expect(current.expected_cash.amount).toBe(2000 + (c.total.amount - half))
      })

      it("cancels the approved card when the second card is declined in the Sandbox", async () => {
        const c = await cart(2)
        const half = Math.floor(c.total.amount / 2)
        const sale = (
          await checkout({
            cart_id: c.id,
            tenders: [
              { type: "card", source_id: "cnon:card-nonce-ok", amount_minor: half },
              { type: "card", source_id: "cnon:card-nonce-declined", amount_minor: c.total.amount - half },
            ],
            idempotency_key: key("sbx-decline"),
          })
        ).data.checkout
        expect(sale.status).toBe("failed")
        const [first] = await squareSyncDb(container).query<{ square_payment_id: string }>(
          `SELECT square_payment_id FROM square_pos_payment WHERE checkout_id = $1 AND position = 0`,
          [sale.id]
        )
        expect((await square.getPayment(merchantId, first!.square_payment_id)).status).toBe("CANCELED")
        expect(await container.resolve(Modules.ORDER).listOrders({})).toHaveLength(0)
      })

      it("pays with a Sandbox gift card source", async () => {
        const c = await cart(1)
        const sale = (await checkout({ cart_id: c.id, tenders: [{ type: "gift_card", source_id: "cnon:gift-card-nonce-ok" }], idempotency_key: key("sbx-gift") })).data.checkout
        expect(sale.status).toBe("completed")
      })

      it("exports the Medusa catalog to the Sandbox seller and maps what came back", async () => {
        await api.post(`/admin/square-sync/bindings/${binding}/settings`, { catalog_source: "medusa", customers: "none", orders: "none" }, manager)
        const result = (await api.post(`/admin/square-sync/bindings/${binding}/export`, { currency: "USD" }, manager)).data
        expect(result.variations).toBeGreaterThan(0)
        const [mapped] = await squareSyncDb(container).query<{ square_variation_id: string }>(
          `SELECT square_variation_id FROM square_variation_map WHERE binding_id = $1 AND variant_id = $2`,
          [binding, variant]
        )
        expect(mapped?.square_variation_id).toMatch(/^[A-Z0-9]+$/)
        // A Medusa sale at a synced location reaches the Sandbox as one adjustment, sent once.
        const [location] = await squareSyncDb(container).query<{ inventory_item_id: string }>(
          `SELECT inventory_item_id FROM square_variation_map WHERE binding_id = $1 AND variant_id = $2`,
          [binding, variant]
        )
        await squareSyncDb(container).query(`UPDATE square_location_map SET inventory_direction = 'medusa_to_square' WHERE binding_id = $1`, [binding])
        const queued = await enqueueSale(squareSyncDb(container), {
          orderId: `order_sbx_${Date.now()}`,
          lines: [{ lineId: "l1", inventoryItemId: location!.inventory_item_id, stockLocationId: seeded.stockLocationId, quantity: 1 }],
        })
        expect(queued.enqueued).toBe(1)
        expect(await dispatchOutbox(squareSyncDb(container), square)).toEqual({ sent: 1, failed: 0 })
        expect(await dispatchOutbox(squareSyncDb(container), square)).toEqual({ sent: 0, failed: 0 })
        // The importer refuses to run against a Medusa-owned catalog.
        expect((await refused(api.post(`/admin/square-sync/bindings/${binding}/import`, { catalog: true }, manager))).data.code).toBe("wrong_direction")
      })

      // Square Terminal, with Square's Sandbox Terminal test device ids
      // (https://developer.squareup.com/docs/devtools/sandbox/testing). The
      // Sandbox simulates the device; no physical Terminal is involved.
      const SANDBOX_TERMINAL = {
        approved: "9fa747a2-25ff-48ee-b078-04381f7c828f",
        buyerCancels: "841100b9-ee60-4537-9bcf-e30b2ba5e215",
        timesOut: "0a956d49-619a-4530-8e5e-8eac603ffc5e",
      }
      async function terminalSale(deviceId: string) {
        const c = await cart(1)
        return (await checkout({ cart_id: c.id, tenders: [{ type: "terminal", device_id: deviceId }], idempotency_key: key("sbx-term") })).data.checkout
      }
      async function verifyUntilSettled(id: string, timeoutMs = 180_000) {
        const deadline = Date.now() + timeoutMs
        for (;;) {
          const latest = (await api.post(`/admin/square-pos/checkouts/${id}/verify`, {}, manager)).data.checkout
          if (latest.status !== "awaiting_payment" || Date.now() > deadline) return latest
          await new Promise((resolve) => setTimeout(resolve, 3000))
        }
      }

      it("Terminal test device approves: the sale completes only after the payment is read back, and Square shows it COMPLETED", async () => {
        const pending = await terminalSale(SANDBOX_TERMINAL.approved)
        expect(pending).toMatchObject({ status: "awaiting_payment", terminal_checkout_id: expect.any(String) })
        const sale = await verifyUntilSettled(pending.id)
        expect(sale.status).toBe("completed")
        const payment = await square.getPayment(merchantId, sale.payments[0].square_payment_id)
        expect(payment).toMatchObject({ status: "COMPLETED", order_id: sale.square_order_id, amount_money: { amount: sale.total.amount } })
      })

      it("Terminal test devices that cancel or time out leave the sale canceled with Square's reason and nothing charged", async () => {
        const canceled = await verifyUntilSettled((await terminalSale(SANDBOX_TERMINAL.buyerCancels)).id)
        expect(canceled).toMatchObject({ status: "canceled", failure_code: "terminal_buyer_canceled", medusa_order_id: null })
        const timedOut = await verifyUntilSettled((await terminalSale(SANDBOX_TERMINAL.timesOut)).id)
        expect(timedOut).toMatchObject({ status: "canceled", failure_code: "terminal_timed_out", medusa_order_id: null })
        expect(await container.resolve(Modules.ORDER).listOrders({})).toHaveLength(0)
      })

      it("the job settles a Terminal sale nobody verified, as it does when a webhook is lost", async () => {
        const pending = await terminalSale(SANDBOX_TERMINAL.approved)
        const deadline = Date.now() + 180_000
        let status = pending.status as string
        while (status === "awaiting_payment" && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 5000))
          await squareSyncDb(container).query(`UPDATE square_pos_checkout SET updated_at = now() - interval '1 minute' WHERE id = $1 AND status = 'awaiting_payment'`, [pending.id])
          await runSquareSync(container)
          status = (await api.get(`/admin/square-pos/checkouts/${pending.id}`, manager)).data.checkout.status
        }
        expect(status).toBe("completed")
      })

      // The Sandbox seller is a US location, so Square's Interac (CAD) Terminal refund cannot succeed here.
      // These calls show what Square answers for the request shapes the client sends (API version 2026-11-18).
      it("Terminal refund calls reach Square: a USD payment is refused, an unknown refund is not found", async () => {
        const sale = await verifyUntilSettled((await terminalSale(SANDBOX_TERMINAL.approved)).id)
        expect(sale.status).toBe("completed")
        const refused = await square
          .createTerminalRefund(merchantId, key("sbx-tr"), {
            payment_id: sale.payments[0].square_payment_id,
            amount_money: { amount: 100, currency: "USD" },
            device_id: SANDBOX_TERMINAL.approved,
            reason: "Sandbox acceptance",
          })
          .then(() => null, (error: { status?: number; code?: string }) => ({ status: error.status, code: error.code }))
        expect(refused?.status).toBeGreaterThanOrEqual(400)
        expect(refused?.status).toBeLessThan(500)
        const missing = await square.getTerminalRefund(merchantId, "not-a-terminal-refund").then(() => null, (error: { status?: number }) => error.status)
        expect(missing).toBe(404)
        const cancelMissing = await square.cancelTerminalRefund(merchantId, "not-a-terminal-refund").then(() => null, (error: { status?: number }) => error.status)
        expect(cancelMissing).toBe(404)
      })

      it("creates a Terminal API pairing code for the Sandbox location", async () => {
        const created = await api.post("/admin/square-pos/devices/codes", { square_location_id: LOC, name: "Sandbox acceptance", idempotency_key: key("sbx-pair") }, manager)
        expect(created.status).toBe(201)
        expect(created.data.device_code).toMatchObject({ status: "UNPAIRED", code: expect.stringMatching(/^[A-Z0-9]{4,}$/) })
        const listed = (await api.get(`/admin/square-pos/devices/codes?square_location_id=${LOC}`, manager)).data.device_codes
        expect(listed.map((c: { id: string }) => c.id)).toContain(created.data.device_code.id)
      })
    },
  })
}
