// M5 done-when (Prompt 3): the storefront's own code, packages/commerce and
// packages/app's product page model, driven against a real Medusa
// (medusaIntegrationTestRunner on a throwaway Postgres database) and a real
// Payload (packages/payload's sync-server.ts over HTTP). No mocks of either,
// and no Redis: Medusa runs its in-memory event bus and default locking.
//
// A guest and a signed-in customer each buy through the Store API with the
// system payment provider; the failed payment uses M4's test-only provider,
// pp_decline_decline (src/modules/test-decline-payment). The Stripe legs, the
// Payment Element and PaymentSheet confirming a real PaymentIntent, are NOT
// VERIFIED here: they need the owner's Stripe test key
// (docs/evidence/M5/DECISIONS.md).
//
// Better Auth is stood in for by a JWKS served from this process, as in
// identity.spec.ts; its tokens have the shape Better Auth's jwt plugin issues.
import { generateKeyPairSync, sign } from "node:crypto"
import { createServer, type Server } from "node:http"

import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { createCommerceSession } from "../../../../packages/auth/src/commerce.ts"
import { createBagStore, type BagStoreOptions } from "../../../../packages/commerce/storefront/bag-store.ts"
import { createCheckoutStore } from "../../../../packages/commerce/storefront/checkout-store.ts"
import { createCommerceClient, type CommerceClient } from "../../../../packages/commerce/storefront/client.ts"
import { productDetail } from "../../../../packages/app/storefront/product-detail.ts"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { address, adminSession, type Api, type Headers } from "../helpers"
import { eventually, PayloadHarness, type StaffSession } from "../payload/harness"

jest.setTimeout(600 * 1000)

const DECLINE_PROVIDER_ID = "pp_decline_decline"
const JWKS_PORT = Number(process.env.M5_JWKS_PORT ?? 39582)
const ISSUER = "http://localhost:3998"
const KID = "better-auth-m5-key"
const { publicKey, privateKey } = generateKeyPairSync("ed25519")

const payload = new PayloadHarness(47000 + (process.pid % 1000) * 2)
process.env.PAYLOAD_SERVER_URL = payload.serverUrl
process.env.PAYLOAD_API_KEY = payload.apiKey
process.env.BETTER_AUTH_JWKS_URL = `http://127.0.0.1:${JWKS_PORT}/payload-api/auth/jwks`
process.env.BETTER_AUTH_ISSUER = ISSUER

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
function betterAuthToken(sub: string, email: string): string {
  const now = Math.floor(Date.now() / 1000)
  const body = { iat: now, exp: now + 15 * 60, iss: ISSUER, aud: ISSUER, sub, email, email_verified: true, name: "Ada Lovelace", role: "customer" }
  const input = `${b64({ alg: "EdDSA", kid: KID, typ: "JWT" })}.${b64(body)}`
  return `${input}.${sign(null, Buffer.from(input), privateKey).toString("base64url")}`
}

function memoryStorage(): BagStoreOptions["storage"] & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) }
}

const NYC = { ...address("10001"), province: "us-ny" }

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api
    let container: MedusaContainer
    let seeded: SeedResult
    let admin: Headers
    let merchandiser: StaffSession
    let jwks: Server
    let product: { id: string; handle: string; variants: { id: string; title: string }[] }
    let ivory: string
    let sage: string
    let soldOut: string

    const baseUrl = () => rawApi.defaults.baseURL as string
    const shopper = (token: () => Promise<string | null> = async () => null): CommerceClient =>
      createCommerceClient({ baseUrl: baseUrl(), publishableKey: seeded.publishableKeys.web, customerToken: token })

    /** A device: its own storage, the client, and the bag and checkout stores, as packages/app builds them. */
    function device(token?: () => Promise<string | null>) {
      const storage = memoryStorage()
      const client = shopper(token)
      const bag = createBagStore({ client: async () => client, storage })
      const checkout = createCheckoutStore({ client: async () => client, bag, storage })
      return { storage, client, bag, checkout }
    }

    async function checkoutWith(d: ReturnType<typeof device>, optionId: string, provider = SYSTEM_PROVIDER_ID) {
      const c = d.checkout.getState()
      expect(await c.submitAddress("ada@atelier.test", NYC)).toBe(true)
      expect(await d.checkout.getState().chooseShipping(optionId)).toBe(true)
      expect(d.checkout.getState().providers).toContain(provider)
      expect(await d.checkout.getState().startPayment(provider)).toBe(true)
      return d.checkout.getState().place()
    }

    beforeAll(async () => {
      jwks = createServer((req, res) => {
        if (req.url !== "/payload-api/auth/jwks") return void res.writeHead(404).end()
        res.writeHead(200, { "content-type": "application/json" })
        res.end(JSON.stringify({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: KID, alg: "EdDSA" }] }))
      })
      await new Promise<void>((resolve) => jwks.listen(JWKS_PORT, "127.0.0.1", resolve))
      await payload.createDatabase()
      await payload.startProxy()
      await payload.start({ fresh: true })
      merchandiser = await payload.staffSession("merchandiser@atelier.test", "merchandiser")
    })
    afterAll(async () => {
      await payload.stop()
      await new Promise((resolve) => jwks.close(resolve))
    })

    beforeEach(async () => {
      container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      await api.post(`/admin/regions/${seeded.regionId}`, { payment_providers: [SYSTEM_PROVIDER_ID, DECLINE_PROVIDER_ID] }, admin)
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const handle = `arc-sofa-${Date.now().toString(36)}`
      product = (
        await api.post(
          "/admin/products",
          {
            title: "Arc Modular Sofa",
            handle,
            description: "Medusa's own description.",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Material", values: ["ivory-boucle", "sage-wool", "charcoal-felt"] }],
            variants: ["ivory-boucle", "sage-wool", "charcoal-felt"].map((value) => ({
              title: value,
              sku: `ARC-${value}-${handle}`,
              manage_inventory: true,
              options: { Material: value },
              prices: [{ currency_code: "usd", amount: 3495 }],
            })),
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      const byTitle = Object.fromEntries(product.variants.map((v) => [v.title, v.id]))
      ivory = byTitle["ivory-boucle"]!
      sage = byTitle["sage-wool"]!
      soldOut = byTitle["charcoal-felt"]!
      for (const [variantId, stock] of [[ivory, 3], [sage, 3], [soldOut, 0]] as const) {
        const variant = (await api.get(`/admin/products/${product.id}/variants/${variantId}?fields=*inventory_items`, admin)).data.variant
        await api.post(
          `/admin/inventory-items/${variant.inventory_items[0].inventory_item_id}/location-levels`,
          { location_id: seeded.stockLocationId, stocked_quantity: stock },
          admin,
        )
      }
    })

    describe("product page", () => {
      it("browses and searches the live catalog by category in the key's channel", async () => {
        const { product_category: living } = (await api.post("/admin/product-categories", { name: "Living", is_active: true, is_internal: false }, admin)).data
        const { product_category: office } = (await api.post("/admin/product-categories", { name: "Office", is_active: true, is_internal: false }, admin)).data
        await api.post(`/admin/products/${product.id}`, { categories: [{ id: living.id }] }, admin)
        const client = shopper()
        expect(await client.products.categories()).toEqual(expect.arrayContaining([{ id: living.id, name: "Living" }, { id: office.id, name: "Office" }]))
        const results = await client.products.list({ query: "  Arc Modular  ", categoryId: living.id, order: "name-asc" })
        expect(results.products.map((p) => p.id)).toEqual([product.id])
        expect(results.nextOffset).toBeNull()
        expect((await client.products.list({ query: "Arc Modular", categoryId: office.id, order: "name-desc" })).products).toEqual([])
        expect((await client.products.list({ query: "No Result Expected" })).products).toEqual([])
        const appClient = createCommerceClient({ baseUrl: baseUrl(), publishableKey: seeded.publishableKeys.app })
        expect((await appClient.products.list({ query: "Arc Modular" })).products).toEqual([])
      })

      it("falls back to Medusa's fields until Payload publishes content, then takes Payload's", async () => {
        const client = shopper()
        // The sync creates the Payload document as a draft: no published content yet.
        const documentId = await eventually(async () => {
          const { docs } = await payload.rest<{ docs: { id: number }[] }>(`/payload-api/products?where[medusaId][equals]=${product.id}&draft=true&depth=0`)
          if (!docs[0]) throw new Error("not synced yet")
          return docs[0].id
        })
        const before = productDetail((await client.products.byHandle(product.handle))!, "web")
        expect(before.contentSource).toBe("medusa")
        expect(before.content.title).toBe("Arc Modular Sofa")
        expect(before.content.designNote).toBe("Medusa's own description.")
        expect(Object.fromEntries(before.options[0]!.values.map((v) => [v.value, v.label]))).toEqual({ "ivory-boucle": "Ivory bouclé", "sage-wool": "Sage wool", "charcoal-felt": "Charcoal felt" })
        const sell = (detail: typeof before) => Object.fromEntries(detail.variants.map((v) => [v.id, [v.price?.amount, v.stock, v.available]]))
        expect(sell(before)).toEqual({ [ivory]: [349500, 3, true], [sage]: [349500, 3, true], [soldOut]: [349500, 0, false] })

        // Payload-authored names take precedence over the bundled display labels;
        // the third retains the bundled name. The Medusa values remain unchanged.
        const materialIds: number[] = []
        for (const [key, name] of [["ivory-boucle", "Studio ivory bouclé"], ["sage-wool", "Studio sage wool"]]) {
          const existing = await payload.rest<{ docs: { id: number }[] }>(`/payload-api/materials?where[key][equals]=${key}&depth=0`)
          if (existing.docs[0]) {
            const updated = await merchandiser.call(`/payload-api/materials/${existing.docs[0].id}`, { method: "PATCH", json: { name } })
            expect(updated.status).toBe(200)
            materialIds.push(existing.docs[0].id)
          } else {
            const created = await merchandiser.call("/payload-api/materials", { method: "POST", json: { key, name, family: "upholstery" } })
            expect(created.status).toBe(201)
            materialIds.push((await created.json()).doc.id)
          }
        }
        const published = await merchandiser.call(`/payload-api/products/${documentId}`, {
          method: "PATCH",
          json: { title: "Arc Modular Sofa", category: "living", designNote: "A low modular sofa on a slim oak plinth.", dimensionsMm: { width: 2400, depth: 980, height: 720 }, materials: materialIds, _status: "published" },
        })
        expect(published.status).toBe(200)

        const after = productDetail((await client.products.byHandle(product.handle))!, "web")
        expect(after.contentSource).toBe("payload")
        expect(after.content.designNote).toBe("A low modular sofa on a slim oak plinth.")
        expect(Object.fromEntries(after.options[0]!.values.map((v) => [v.value, v.label]))).toEqual({ "ivory-boucle": "Studio ivory bouclé", "sage-wool": "Studio sage wool", "charcoal-felt": "Charcoal felt" })
        expect(sell(after)).toEqual(sell(before))

        // Payload down: the page still sells, on Medusa's fields.
        payload.setMode({ kind: "down" })
        try {
          const down = productDetail((await client.products.byHandle(product.handle))!, "app")
          expect(down.contentSource).toBe("medusa")
          expect(Object.fromEntries(down.options[0]!.values.map((v) => [v.value, v.label]))).toEqual({ "ivory-boucle": "Ivory bouclé", "sage-wool": "Sage wool", "charcoal-felt": "Charcoal felt" })
          expect(sell(down)).toEqual(sell(before))
        } finally {
          payload.setMode({ kind: "pass" })
        }
      })
    })

    describe("guest", () => {
      it("buys with a bag kept on the device, and the device forgets the bag once ordered", async () => {
        const d = device()
        expect(await d.bag.getState().add(ivory, 2)).toBe(true)
        const cartId = d.bag.getState().cartId!
        const receiptPath = `/store/carts/${cartId}/checkout-status`
        const web = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
        await expect(api.get(receiptPath, web)).rejects.toMatchObject({ response: { status: 404 } })
        expect(JSON.parse(d.storage.data.get("atelier-bag")!).state).toEqual({ cartId: d.bag.getState().cartId, count: 2, owner: null })

        // A relaunch: a new store over the same storage finds the same bag.
        const relaunched = createBagStore({ client: async () => d.client, storage: d.storage })
        await relaunched.persist.rehydrate()
        await relaunched.getState().load()
        expect(relaunched.getState().cart?.items?.[0]?.quantity).toBe(2)

        expect(await checkoutWith(d, seeded.shippingOptionId)).toBe(true)
        const order = d.checkout.getState().order!
        expect(order.total).toBe(6990)
        const receipt = await rawApi.get(receiptPath, web)
        expect(receipt.headers["cache-control"]).toBe("private, no-store")
        expect(receipt.data).toEqual({
          order: { id: order.id, display_id: expect.any(Number), status: expect.any(String), payment_status: "authorized", total: 6990, currency_code: "usd" },
        })
        await expect(api.get(receiptPath, { headers: { "x-publishable-api-key": seeded.publishableKeys.app } })).rejects.toMatchObject({ response: { status: 404 } })
        expect(d.bag.getState().cartId).toBeNull()
        expect(JSON.parse(d.storage.data.get("atelier-checkout")!).state).toEqual({ orderId: order.id, receiptCartId: cartId })

        // The opaque completed cart ID restores only the reduced receipt after a fresh launch.
        const restoredCheckout = createCheckoutStore({ client: async () => d.client, bag: relaunched, storage: d.storage })
        await restoredCheckout.persist.rehydrate()
        expect(restoredCheckout.getState().order).toBeNull()
        await restoredCheckout.getState().loadOrder()
        expect(restoredCheckout.getState().order).toEqual(receipt.data.order)
      })

      it("applies a promotion code and refuses one that does not exist", async () => {
        await api.post(
          "/admin/promotions",
          { code: "WELCOME10", type: "standard", status: "active", application_method: { type: "percentage", target_type: "order", allocation: "across", value: 10, currency_code: "usd" } },
          admin,
        )
        const d = device()
        await d.bag.getState().add(ivory)
        expect(await d.bag.getState().applyPromotion("NOT-A-CODE")).toBe(false)
        expect(d.bag.getState().error?.kind).toBe("refused")
        expect(await d.bag.getState().applyPromotion(" WELCOME10 ")).toBe(true)
        expect(d.bag.getState().cart?.discount_total).toBe(349.5)
        expect(await checkoutWith(d, seeded.shippingOptionId)).toBe(true)
        expect(d.checkout.getState().order!.total).toBe(3145.5)
      })

      it("refuses an out-of-stock variant and leaves the bag as it was", async () => {
        const d = device()
        await d.bag.getState().add(sage)
        expect(await d.bag.getState().add(soldOut)).toBe(false)
        expect(d.bag.getState().error?.message).toMatch(/inventory|stock/i)
        await d.bag.getState().load()
        expect(d.bag.getState().cart?.items?.map((i) => i.variant_id)).toEqual([sage])
      })

      it("keeps the bag after a declined payment and places the order with another payment", async () => {
        const d = device()
        await d.bag.getState().add(ivory)
        expect(await checkoutWith(d, seeded.shippingOptionId, DECLINE_PROVIDER_ID)).toBe(false)
        expect(d.checkout.getState().error?.kind).toBe("refused")
        expect(d.bag.getState().cartId).not.toBeNull()
        expect(await d.checkout.getState().startPayment(SYSTEM_PROVIDER_ID)).toBe(true)
        expect(await d.checkout.getState().place()).toBe(true)
      })

      it("holds a white-glove slot, and refuses a full one", async () => {
        const d = device()
        await d.bag.getState().add(ivory)
        expect(await d.checkout.getState().submitAddress("ada@atelier.test", NYC)).toBe(true)
        expect(d.checkout.getState().slots?.available).toBe(true)
        expect(await d.checkout.getState().chooseShipping(seeded.whiteGloveOptionId)).toBe(true)
        expect(d.checkout.getState().step).toBe("delivery")
        const slots = d.checkout.getState().slots
        if (!slots?.available) throw new Error("no slots")
        const [first, second] = slots.slots

        // Four other bags take every place in the first slot.
        for (let i = 0; i < 4; i++) {
          const other = device()
          await other.bag.getState().add(sage)
          await other.checkout.getState().submitAddress(`other${i}@atelier.test`, NYC)
          await other.checkout.getState().chooseShipping(seeded.whiteGloveOptionId)
          expect(await other.checkout.getState().holdSlot(first!.id)).toBe(true)
        }
        expect(await d.checkout.getState().holdSlot(first!.id)).toBe(false)
        expect(d.checkout.getState().error?.message).toMatch(/slot is full/)
        expect(await d.checkout.getState().holdSlot(second!.id)).toBe(true)
        expect(d.checkout.getState().step).toBe("payment")
        expect(await d.checkout.getState().startPayment(SYSTEM_PROVIDER_ID)).toBe(true)
        expect(await d.checkout.getState().place()).toBe(true)
        expect(d.checkout.getState().order!.shipping_total).toBe(250)
      })
    })

    describe("signed in", () => {
      it("merges the guest bag on sign-in, buys, and reads the order, its tracking and a return from Medusa", async () => {
        let jwt: string | null = null
        const session = createCommerceSession({
          medusaURL: baseUrl(),
          publishableKey: seeded.publishableKeys.web,
          payloadURL: `http://127.0.0.1:${payload.payloadPort}`,
          auth: {
            sessionJwt: async () => (jwt ? { ok: true, data: jwt } : { ok: false, error: { code: "UNAUTHORIZED", message: "signed out" } as never }),
            sessionHeaders: async () => ({}),
          },
        })
        const d = device(async () => {
          const t = await session.token()
          return t.ok ? t.data : null
        })
        await d.bag.getState().add(ivory)
        const guestCartId = d.bag.getState().cartId!

        jwt = betterAuthToken("501", "ada@atelier.test")
        const signedIn = await session.signIn(guestCartId)
        if (!signedIn.ok) throw new Error(signedIn.reason)
        d.bag.getState().adopt(signedIn.data.cart as never, signedIn.data.customerId)
        await d.bag.getState().load()
        expect(d.bag.getState().owner).toBe(signedIn.data.customerId)
        expect(d.bag.getState().count).toBe(1)

        // The same customer on a second device sees the same bag.
        const phone = await session.cart()
        expect(phone.ok && phone.data?.id).toBe(d.bag.getState().cartId)

        await d.bag.getState().add(sage)
        expect(await checkoutWith(d, seeded.shippingOptionId)).toBe(true)
        const placed = d.checkout.getState().order!

        const orders = await d.client.orders.list()
        expect(orders.map((o) => o.id)).toEqual([placed.id])
        const order = await d.client.orders.retrieve(placed.id)
        expect(order.fulfillment_status).toBe("not_fulfilled")

        // Staff ship one chair: tracking reads the fulfilment and its tracking number.
        const lineId = order.items!.find((i) => i.variant_id === ivory)!.id
        const fulfilled = (await api.post(`/admin/orders/${placed.id}/fulfillments?fields=*fulfillments`, { location_id: seeded.stockLocationId, items: [{ id: lineId, quantity: 1 }] }, admin)).data.order
        await api.post(
          `/admin/orders/${placed.id}/fulfillments/${fulfilled.fulfillments[0].id}/shipments`,
          { items: [{ id: lineId, quantity: 1 }], labels: [{ tracking_number: "1Z999", tracking_url: "https://track.atelier.test/1Z999", label_url: "https://track.atelier.test/label" }] },
          admin,
        )
        const shipped = await d.client.orders.retrieve(placed.id)
        expect(shipped.fulfillments?.length).toBe(1)
        const tracking = await d.client.orders.status(placed.id)
        expect(tracking.fulfillments).toHaveLength(1)
        expect(tracking.fulfillments[0]!.shipped_at).not.toBeNull()
        expect(tracking.fulfillments[0]!.tracking).toEqual([{ number: "1Z999", url: "https://track.atelier.test/1Z999" }])

        const requested = await d.client.orders.requestReturn(shipped as never, [{ id: lineId, quantity: 1 }])
        expect(requested.id).toMatch(/^ret/)
        const afterReturn = await d.client.orders.status(placed.id)
        expect(afterReturn.returns.map((r) => r.id)).toEqual([requested.id])
        expect(afterReturn.returns[0]!.items).toEqual([{ item_id: lineId, quantity: 1 }])

        // Staff exchange the other piece; the customer reads the exchange too.
        const sageLine = order.items!.find((i) => i.variant_id === sage)!.id
        const second = (await api.post(`/admin/orders/${placed.id}/fulfillments?fields=*fulfillments`, { location_id: seeded.stockLocationId, items: [{ id: sageLine, quantity: 1 }] }, admin)).data.order
        expect(second.fulfillments).toHaveLength(2)
        const { exchange } = (await api.post("/admin/exchanges", { order_id: placed.id }, admin)).data
        await api.post(`/admin/exchanges/${exchange.id}/inbound/items`, { items: [{ id: sageLine, quantity: 1 }] }, admin)
        await api.post(`/admin/exchanges/${exchange.id}/outbound/items`, { items: [{ variant_id: ivory, quantity: 1 }] }, admin)
        await api.post(`/admin/exchanges/${exchange.id}/request`, {}, admin)
        const afterExchange = await d.client.orders.status(placed.id)
        expect(afterExchange.exchanges.map((e) => [e.id, e.canceled_at, e.additional_items.map((i) => i.quantity)])).toEqual([[exchange.id, null, [1]]])

        // A guest who knows the order id cannot request a return for it.
        const anonymous = shopper()
        const receiptPath = `/store/carts/${guestCartId}/checkout-status`
        const headers = { "x-publishable-api-key": seeded.publishableKeys.web }
        const owner = await session.token()
        if (!owner.ok) throw new Error("missing checkout owner token")
        expect((await api.get(receiptPath, { headers: { ...headers, authorization: `Bearer ${owner.data}` } })).data.order.id).toBe(placed.id)
        await expect(api.get(receiptPath, { headers })).rejects.toMatchObject({ response: { status: 404 } })
        await expect(anonymous.orders.retrieve(placed.id)).rejects.toMatchObject({ kind: "refused", status: 401 })
        await expect(anonymous.orders.requestReturn(shipped as never, [{ id: sageLine, quantity: 1 }])).rejects.toMatchObject({ kind: "refused", status: 401 })

        // Another customer cannot read this order's returns, or request one.
        jwt = betterAuthToken("502", "grace@atelier.test")
        session.signOut()
        const other = await session.token()
        if (!other.ok) throw new Error("missing other customer token")
        await expect(api.get(receiptPath, { headers: { ...headers, authorization: `Bearer ${other.data}` } })).rejects.toMatchObject({ response: { status: 404 } })
        await expect(d.client.orders.status(placed.id)).rejects.toMatchObject({ kind: "not-found" })
        await expect(d.client.orders.retrieve(placed.id)).rejects.toMatchObject({ kind: "not-found" })
        await expect(d.client.orders.requestReturn(shipped as never, [{ id: sageLine, quantity: 1 }])).rejects.toMatchObject({ kind: "not-found" })
      })
    })
  },
})
