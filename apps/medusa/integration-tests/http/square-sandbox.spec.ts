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
// It never proves Terminal or any hardware.
import { asValue } from "@medusajs/framework/awilix"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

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
    },
  })
}
