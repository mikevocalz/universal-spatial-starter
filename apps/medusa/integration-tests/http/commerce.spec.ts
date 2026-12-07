// Commerce setup in Medusa: shipping with white-glove slots, tax,
// promotions, inventory, returns and exchanges, quotes, material samples, and
// the failure cases (an oversold variant, a full slot, an expired promo, a
// failed payment). Runs against a real Medusa on a throwaway Postgres database
// that medusaIntegrationTestRunner creates, restores before every test, and
// drops. No Redis: the Locking Module and event bus are Medusa's defaults.
//
// Payments use Medusa's system provider, and the declined card is
// src/modules/test-decline-payment. The Stripe legs (Stripe Tax and a
// real Stripe payment) are NOT VERIFIED here: they need a Stripe test key,
// which is an owner action (docs/adr/0015-commerce-and-stripe-boundary.md).
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { cancelExpiredAuthorizations } from "../../src/jobs/cancel-expired-authorizations"
import { releaseExpiredDeliveryHolds } from "../../src/jobs/release-expired-delivery-holds"
import { NOTIFICATION_TABLE, type OutboxConnection } from "../../src/modules/business-notifications/outbox"
import { bookableDates, deliveryWindowInstants } from "../../src/modules/delivery-slot/schedule"
import type { Booking } from "../../src/modules/delivery-slot/service"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, STORE, type SeedResult } from "../../src/scripts/seed"
import { seedCatalog } from "../../src/scripts/seed-catalog"
import { SEED_INVENTORY_LOCATION } from "../../src/scripts/seed-catalog-inventory"
import { SAMPLES, seedSamples } from "../../src/scripts/seed-samples"
import { SYSTEM_TAX_PROVIDER_ID } from "../../src/tax-providers"
import { deliverySlots } from "../../src/white-glove"
import { address, adminSession, refused, type Api, type Headers } from "../helpers"

jest.setTimeout(180 * 1000)

const DECLINE_PROVIDER_ID = "pp_decline_decline"
const STOCK = 3

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api
    let container: MedusaContainer
    let seeded: SeedResult
    let admin: Headers
    let store: Headers
    let oak: string
    let walnut: string
    let sample: string
    let oakInventory: string

    beforeEach(async () => {
      container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }

      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Oslo lounge chair",
            handle: "oslo-lounge-chair",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Material", values: ["Oiled oak", "Walnut"] }],
            variants: [
              { title: "Oiled oak", sku: "OSLO-OAK", manage_inventory: true, options: { Material: "Oiled oak" }, prices: [{ currency_code: "usd", amount: 1250 }] },
              { title: "Walnut", sku: "OSLO-WALNUT", manage_inventory: true, options: { Material: "Walnut" }, prices: [{ currency_code: "usd", amount: 1250 }] },
            ],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      const byTitle = Object.fromEntries(product.variants.map((v: { title: string; id: string }) => [v.title, v.id]))
      oak = byTitle["Oiled oak"]
      walnut = byTitle["Walnut"]
      for (const variantId of [oak, walnut]) {
        const variant = (await api.get(`/admin/products/${product.id}/variants/${variantId}?fields=*inventory_items`, admin)).data.variant
        const itemId = variant.inventory_items[0].inventory_item_id
        if (variantId === oak) oakInventory = itemId
        await api.post(`/admin/inventory-items/${itemId}/location-levels`, { location_id: seeded.stockLocationId, stocked_quantity: STOCK }, admin)
      }

      const samples = await seedSamples(container, [{ materialOptions: ["oiled-oak", "ivory-boucle"] }])
      const sampleProduct = (await api.get(`/admin/products/${samples.productId}?fields=*variants`, admin)).data.product
      sample = sampleProduct.variants.find((v: { sku: string }) => v.sku === "sample-oiled-oak").id
    })

    it("resumes a catalog draft with incomplete warehouse stock without restocking existing levels", async () => {
      const handle = "interrupted-seed-chair"
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (await api.post("/admin/products", {
        title: "Interrupted Seed Chair",
        handle,
        status: "draft",
        metadata: { [SEED_INVENTORY_LOCATION]: seeded.stockLocationId, merchantNote: "retain" },
        shipping_profile_id: profile!.id,
        sales_channels: [{ id: seeded.salesChannels.web }],
        options: [{ title: "Material", values: ["oak", "walnut"] }],
        variants: ["oak", "walnut"].map((material) => ({
          title: material,
          sku: `${handle}-${material}`,
          manage_inventory: true,
          options: { Material: material },
          prices: [{ currency_code: "usd", amount: 250 }],
        })),
      }, admin)).data.product
      const bySku = Object.fromEntries(product.variants.map((v: { sku: string; id: string }) => [v.sku, v.id]))
      const inventoryId = async (key: string) => {
        const variant = (await api.get(`/admin/products/${product.id}/variants/${bySku[`${handle}-${key}`]}?fields=*inventory_items`, admin)).data.variant
        return variant.inventory_items[0].inventory_item_id as string
      }
      const oakId = await inventoryId("oak")
      const walnutId = await inventoryId("walnut")
      await api.post(`/admin/inventory-items/${oakId}/location-levels`, { location_id: seeded.stockLocationId, stocked_quantity: 0 }, admin)

      const draft = { slug: handle, title: "Interrupted Seed Chair", priceFromUSDCents: 25000, dimensionsMm: { width: 500, depth: 500, height: 500 }, materialOptions: ["oak", "walnut"] }
      const products = container.resolve(Modules.PRODUCT)
      const inventory = container.resolve(Modules.INVENTORY)
      const readLevels = () => inventory.listInventoryLevels({ inventory_item_id: [oakId, walnutId], location_id: seeded.stockLocationId })
      const levelsBefore = await readLevels()
      expect(levelsBefore.map((level) => level.inventory_item_id)).toEqual([oakId])

      expect(await seedCatalog(container, [draft])).toEqual({ created: 0, skipped: 1 })
      const after = await products.retrieveProduct(product.id)
      expect(after.status).toBe("published")
      expect(after.metadata?.merchantNote).toBe("retain")
      expect(after.metadata?.[SEED_INVENTORY_LOCATION] ?? null).toBeNull()
      expect(Object.fromEntries((await readLevels()).map((level) => [level.inventory_item_id, Number(level.stocked_quantity)]))).toEqual({
        [oakId]: 0, [walnutId]: 10,
      })

      const [walnutLevel] = await inventory.listInventoryLevels({ inventory_item_id: walnutId, location_id: seeded.stockLocationId })
      await inventory.deleteInventoryLevels(walnutLevel!.id)
      expect(await seedCatalog(container, [draft])).toEqual({ created: 0, skipped: 1 })
      expect((await readLevels()).map((level) => level.inventory_item_id)).toEqual([oakId])
    })

    // A bag on the web channel with an address, ready for shipping and payment.
    async function bag(items: { variant_id: string; quantity: number }[], postcode = "10001", headers = store) {
      let cart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@atelier.test" }, headers)).data.cart
      for (const item of items) cart = (await api.post(`/store/carts/${cart.id}/line-items`, item, headers)).data.cart
      cart = (await api.post(`/store/carts/${cart.id}`, { shipping_address: address(postcode) }, headers)).data.cart
      return cart as { id: string }
    }

    const ship = (cartId: string, optionId: string) => api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: optionId }, store)

    async function pay(cartId: string, provider = SYSTEM_PROVIDER_ID) {
      const collection = (await api.post("/store/payment-collections", { cart_id: cartId }, store)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: provider }, store)
    }

    const complete = (cartId: string) => api.post(`/store/carts/${cartId}/complete`, {}, store)

    const reservedFor = async (inventoryItemId: string) =>
      ((await api.get(`/admin/reservations?inventory_item_id[]=${inventoryItemId}`, admin)).data.reservations as { quantity: number }[]).reduce(
        (sum, r) => sum + r.quantity,
        0,
      )

    async function firstSlot(cartId: string) {
      const body = (await api.get(`/store/carts/${cartId}/delivery-slots`, store)).data
      return body.slots[0] as { id: string; date: string; remaining: number }
    }

    const bookingsFor = async (cartId: string) =>
      (await deliverySlots(container).listDeliveryBookings({ cart_id: cartId })) as unknown as Booking[]

    async function placedOrder(postcode = "10001") {
      const cart = await bag([{ variant_id: oak, quantity: 1 }], postcode)
      await ship(cart.id, seeded.shippingOptionId)
      await pay(cart.id)
      const done = (await complete(cart.id)).data
      expect(done.type).toBe("order")
      return done.order as { id: string; items: { id: string; variant_id: string }[]; total: number }
    }

    describe("shipping", () => {
      it("offers parcel and white-glove in New York City, and refuses white-glove elsewhere", async () => {
        const nyc = await bag([{ variant_id: oak, quantity: 1 }], "11201")
        const options = (await api.get(`/store/shipping-options?cart_id=${nyc.id}`, store)).data.shipping_options.map((o: { id: string }) => o.id)
        expect(options).toEqual(expect.arrayContaining([seeded.shippingOptionId, seeded.whiteGloveOptionId]))
        expect((await ship(nyc.id, seeded.whiteGloveOptionId)).status).toBe(200)

        const sf = await bag([{ variant_id: oak, quantity: 1 }], "94103")
        const slots = (await api.get(`/store/carts/${sf.id}/delivery-slots`, store)).data
        expect(slots).toMatchObject({ available: false, slots: [] })
        const refusal = await refused(ship(sf.id, seeded.whiteGloveOptionId))
        expect(refusal.status).toBe(400)
        expect(refusal.data.message).toMatch(/New York City only/)
        expect((await ship(sf.id, seeded.shippingOptionId)).status).toBe(200)
      })

      it("lists slots by postcode and date: three windows a day, Monday to Saturday, four places each", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        const body = (await api.get(`/store/carts/${cart.id}/delivery-slots`, store)).data
        expect(body.available).toBe(true)
        expect(body.zone.name).toBe(STORE.deliveryZone.name)
        const dates = bookableDates({ ...STORE.deliveryZone, postal_prefixes: [...STORE.deliveryZone.postal_prefixes], weekdays: [...STORE.deliveryZone.weekdays] }, new Date())
        expect(body.slots).toHaveLength(dates.length * 3)
        expect(new Set(body.slots.map((s: { date: string }) => new Date(`${s.date}T12:00:00Z`).getUTCDay()))).not.toContain(0)
        expect(body.slots.every((s: { remaining: number }) => s.remaining === 4)).toBe(true)
      })

      it("holds a slot with the bag and confirms it with the order", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.whiteGloveOptionId)
        const slot = await firstSlot(cart.id)
        const { hold } = (await api.post(`/store/carts/${cart.id}/delivery-slot`, { slot_id: slot.id }, store)).data
        expect(hold.slot_id).toBe(slot.id)
        const minutes = (new Date(hold.expires_at).getTime() - Date.now()) / 60_000
        expect(minutes).toBeGreaterThan(STORE.deliveryZone.hold_minutes - 1)
        expect(minutes).toBeLessThanOrEqual(STORE.deliveryZone.hold_minutes)
        expect((await firstSlot(cart.id)).remaining).toBe(4) // the bag's own hold stays open to it

        await pay(cart.id)
        const done = (await complete(cart.id)).data
        expect(done.type).toBe("order")
        expect(done.order.shipping_total).toBe(STORE.whiteGlove.amount)

        // order.placed attaches the order id (src/subscribers/delivery-slot-order.ts).
        let booking: Booking | undefined
        for (let i = 0; i < 40 && !booking?.order_id; i++) {
          booking = (await bookingsFor(cart.id)).find((b) => b.status === "confirmed")
          if (!booking?.order_id) await new Promise((r) => setTimeout(r, 250))
        }
        expect(booking).toMatchObject({ status: "confirmed", order_id: done.order.id, expires_at: null })

        const other = await bag([{ variant_id: walnut, quantity: 1 }])
        expect((await api.get(`/store/carts/${other.id}/delivery-slots`, store)).data.slots.find((s: { id: string }) => s.id === slot.id).remaining).toBe(3)
      })

      it("reschedules a confirmed delivery without losing capacity or duplicating the outbox on rejected or concurrent moves", async () => {
        const restoreEnv = jest.replaceProperty(process, "env", {
          ...process.env, BUSINESS_NOTIFICATION_CAPTURE_ENABLED: "true", BUSINESS_NOTIFICATION_DISPATCH_ENABLED: "false",
        })
        try {
          await exerciseDeliveryMove()
        } finally {
          restoreEnv.restore()
        }
      })

      async function exerciseDeliveryMove() {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.whiteGloveOptionId)
        const slot = await firstSlot(cart.id)
        await api.post(`/store/carts/${cart.id}/delivery-slot`, { slot_id: slot.id }, store)
        await pay(cart.id)
        const done = (await complete(cart.id)).data
        expect(done.type).toBe("order")
        let booking: Booking | undefined
        for (let i = 0; i < 40 && !booking?.order_id; i++) {
          booking = (await bookingsFor(cart.id))[0]
          if (!booking?.order_id) await new Promise((resolve) => setTimeout(resolve, 250))
        }
        expect(booking).toMatchObject({ order_id: done.order.id, schedule_revision: 0 })
        const route = `/admin/delivery-calendar/${booking!.id}/reschedule`
        const read = `${route}?date=${slot.date}`
        expect((await refused(api.get(read, store))).status).toBe(401)
        expect((await refused(api.get(`${route}?date=2026-02-30`, admin))).status).toBe(400)
        const options = (await api.get(read, admin)).data
        expect(options.booking).toMatchObject({ order_id: done.order.id, time_zone: STORE.deliveryZone.time_zone, date: slot.date })
        expect(options.booking).not.toHaveProperty("cart_id")
        expect(options.options).toHaveLength(2)
        const [full, free] = options.options as [{ id: string }, { id: string }]
        const change = (window_id: string) => ({ date: slot.date, window_id, expected_revision: 0 })
        expect((await refused(api.post(route, change(free.id), store))).status).toBe(401)
        expect((await refused(api.post(route, { ...change(free.id), date: "2001-01-01" }, admin))).status).toBe(409)

        // Reserve three of four destinations. A staff move and a real
        // checkout hold compete for the remaining place via the same lock.
        for (let i = 0; i < 3; i++) {
          const competitor = await bag([{ variant_id: walnut, quantity: 1 }])
          await ship(competitor.id, seeded.whiteGloveOptionId)
          await api.post(`/store/carts/${competitor.id}/delivery-slot`, { slot_id: `${full.id}@${slot.date}` }, store)
        }
        const last = await bag([{ variant_id: walnut, quantity: 1 }])
        await ship(last.id, seeded.whiteGloveOptionId)
        const capacityRace = await Promise.allSettled([
          api.post(route, change(full.id), admin),
          api.post(`/store/carts/${last.id}/delivery-slot`, { slot_id: `${full.id}@${slot.date}` }, store),
        ])
        expect(capacityRace.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1)
        if (capacityRace[0]?.status === "rejected") {
          expect(capacityRace[0].reason.response.status).toBe(409)
          expect((await bookingsFor(cart.id))[0]).toMatchObject({ window_id: booking!.window_id, schedule_revision: 0 })
          const concurrent = await Promise.allSettled([
            api.post(route, change(free.id), admin),
            api.post(route, change(free.id), admin),
          ])
          expect(concurrent.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1)
          const stale = concurrent.find((outcome) => outcome.status === "rejected")
          expect(stale?.reason.response.status).toBe(409)
        } else {
          expect((await refused(api.post(route, change(free.id), admin))).status).toBe(409)
        }
        const [moved] = await bookingsFor(cart.id)
        expect(moved).toMatchObject({ id: booking!.id, order_id: done.order.id, schedule_revision: 1, status: "confirmed" })
        expect([full.id, free.id]).toContain(moved!.window_id)
        const reread = (await api.get(read, admin)).data
        expect(reread.booking).toMatchObject({ schedule_revision: 1, window: { id: moved!.window_id } })
        const fresh = (await api.get(`/store/carts/${last.id}/delivery-slots`, store)).data.slots
        expect(fresh.find((candidate: { id: string }) => candidate.id === slot.id).remaining).toBe(4)
        const db = container.resolve<OutboxConnection>(ContainerRegistrationKeys.PG_CONNECTION)
        const { rows } = await db.raw(
          `select subject_type, occurrence_id, context from ${NOTIFICATION_TABLE} where event = ? and subject_id = ?`,
          ["delivery_rescheduled", done.order.id],
        )
        expect(rows).toEqual([{
          subject_type: "order",
          occurrence_id: `${moved!.id}:1`,
          context: { ...deliveryWindowInstants(reread.booking.time_zone, slot.date, reread.booking.window), timeZone: reread.booking.time_zone, displayId: done.order.display_id },
        }])
      }

      it("refuses a white-glove checkout without a slot", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.whiteGloveOptionId)
        await pay(cart.id)
        const refusal = await refused(complete(cart.id))
        expect(refusal.data.message).toMatch(/Choose a delivery slot/)
      })

      it("refuses a fifth bag for a full slot", async () => {
        const carts = []
        for (let i = 0; i < 5; i++) {
          const cart = await bag([{ variant_id: oak, quantity: 1 }])
          await ship(cart.id, seeded.whiteGloveOptionId)
          carts.push(cart)
        }
        const slot = await firstSlot(carts[0]!.id)
        for (const cart of carts.slice(0, 4)) {
          expect((await api.post(`/store/carts/${cart.id}/delivery-slot`, { slot_id: slot.id }, store)).status).toBe(200)
        }
        const refusal = await refused(api.post(`/store/carts/${carts[4]!.id}/delivery-slot`, { slot_id: slot.id }, store))
        expect(refusal.status).toBe(400)
        expect(refusal.data.message).toMatch(/slot is full/)
        expect((await firstSlot(carts[4]!.id)).remaining).toBe(0)
        expect(await bookingsFor(carts[4]!.id)).toHaveLength(0)
      })

      it("holds only for a bag with items on white-glove, and never extends a hold", async () => {
        const empty = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
        await api.post(`/store/carts/${empty.id}`, { shipping_address: address("10001") }, store)
        const slot = (await api.get(`/store/carts/${empty.id}/delivery-slots`, store)).data.slots[0]
        expect((await refused(api.post(`/store/carts/${empty.id}/delivery-slot`, { slot_id: slot.id }, store))).data.message).toMatch(/Add something/)

        const parcel = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(parcel.id, seeded.shippingOptionId)
        expect((await refused(api.post(`/store/carts/${parcel.id}/delivery-slot`, { slot_id: slot.id }, store))).data.message).toMatch(/Choose white-glove/)

        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.whiteGloveOptionId)
        const first = (await api.post(`/store/carts/${cart.id}/delivery-slot`, { slot_id: slot.id }, store)).data.hold
        await new Promise((r) => setTimeout(r, 50))
        const again = (await api.post(`/store/carts/${cart.id}/delivery-slot`, { slot_id: slot.id }, store)).data.hold
        expect(again.id).toBe(first.id)
        expect(again.expires_at).toBe(first.expires_at)
      })

      it("holds one slot per bag even under parallel requests", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.whiteGloveOptionId)
        const slots = (await api.get(`/store/carts/${cart.id}/delivery-slots`, store)).data.slots.slice(0, 6)
        await Promise.allSettled(slots.map((s: { id: string }) => api.post(`/store/carts/${cart.id}/delivery-slot`, { slot_id: s.id }, store)))
        expect((await bookingsFor(cart.id)).filter((b) => b.status === "held")).toHaveLength(1)
      })

      it("lets a held slot expire", async () => {
        const first = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(first.id, seeded.whiteGloveOptionId)
        const slot = await firstSlot(first.id)
        await api.post(`/store/carts/${first.id}/delivery-slot`, { slot_id: slot.id }, store)
        const second = await bag([{ variant_id: walnut, quantity: 1 }])
        expect((await api.get(`/store/carts/${second.id}/delivery-slots`, store)).data.slots[0].remaining).toBe(3)

        // Thirty minutes pass.
        const [held] = await bookingsFor(first.id)
        await deliverySlots(container).updateDeliveryBookings({ id: held!.id, expires_at: new Date(Date.now() - 1000) })

        expect((await api.get(`/store/carts/${second.id}/delivery-slots`, store)).data.slots[0].remaining).toBe(4)
        await pay(first.id)
        const refusal = await refused(complete(first.id))
        expect(refusal.data.message).toMatch(/hold has expired|Choose a delivery slot for white-glove delivery/)
        // The real scheduled job may have already released the backdated hold.
        // Verify the stored state regardless of which caller performed cleanup.
        await releaseExpiredDeliveryHolds(container)
        expect((await bookingsFor(first.id)).find((b) => b.id === held!.id)?.status).toBe("released")

        // Advance only the cleanup clock for a fresh hold. The wall-clock job
        // cannot claim it first, so we can assert the exact count and idempotency.
        await api.post(`/store/carts/${first.id}/delivery-slot`, { slot_id: slot.id }, store)
        const freshHold = (await bookingsFor(first.id)).find((b) => b.status === "held")!
        expect(new Date(freshHold.expires_at!).getTime()).toBeGreaterThan(Date.now())
        const afterExpiry = new Date(new Date(freshHold.expires_at!).getTime() + 1000)
        expect(await releaseExpiredDeliveryHolds(container, afterExpiry)).toBe(1)
        expect((await bookingsFor(first.id)).find((b) => b.id === freshHold.id)?.status).toBe("released")
        expect(await releaseExpiredDeliveryHolds(container, afterExpiry)).toBe(0)

        // A new hold brings the bag back to checkout.
        await api.post(`/store/carts/${first.id}/delivery-slot`, { slot_id: slot.id }, store)
        expect((await complete(first.id)).data.type).toBe("order")
      })
    })

    describe("tax", () => {
      it("uses Medusa's system provider without STRIPE_API_KEY, and Medusa computes the tax", async () => {
        const taxRegion = (await container.resolve(Modules.TAX).listTaxRegions({ country_code: "us" })).find((r) => !r.parent_id)!
        expect(taxRegion.provider_id).toBe(SYSTEM_TAX_PROVIDER_ID)
        // A rate the merchant would enter in the admin; Stripe Tax replaces it when the key is set.
        await api.post("/admin/tax-rates", { tax_region_id: taxRegion.id, name: "NY test rate", code: "NY", rate: 8, is_default: true }, admin)

        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.shippingOptionId)
        const totals = (await api.get(`/store/carts/${cart.id}?fields=tax_total,total,*items.tax_lines`, store)).data.cart
        expect(totals.items[0].tax_lines[0]).toMatchObject({ rate: 8, provider_id: "system" })
        expect(totals.tax_total).toBe(100)
        expect(totals.total).toBe(1350)
      })
    })

    describe("promotions", () => {
      it("reads a live campaign and its promotion from Admin, then applies the code to the bag and order", async () => {
        const day = 24 * 60 * 60 * 1000
        await api.post(
          "/admin/promotions",
          {
            code: "WELCOME10",
            type: "standard",
            status: "active",
            campaign: {
              name: "Welcome to Atelier",
              campaign_identifier: "welcome",
              starts_at: new Date(Date.now() - day).toISOString(),
              ends_at: new Date(Date.now() + day).toISOString(),
            },
            application_method: { type: "percentage", target_type: "order", allocation: "across", value: 10, currency_code: "usd" },
          },
          admin,
        )
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        const secret = (await api.post("/admin/api-keys", { title: "Promotions CRM test", type: "secret" }, admin)).data.api_key
        const headers = { headers: { authorization: `Basic ${secret.token}` } }
        const promotions = (await api.get("/admin/promotions?limit=20&offset=0&fields=id,code,status,type,is_automatic,campaign.name", headers)).data
        const campaigns = (await api.get("/admin/campaigns?limit=20&offset=0&fields=id,name,campaign_identifier,starts_at,ends_at", headers)).data
        const campaign = campaigns.campaigns.find((entry: { campaign_identifier: string }) => entry.campaign_identifier === "welcome")
        expect(campaign).toMatchObject({ id: expect.any(String), name: "Welcome to Atelier" })
        expect(promotions.promotions).toEqual(expect.arrayContaining([expect.objectContaining({
          code: "WELCOME10",
          campaign: expect.objectContaining({ id: campaign.id, name: campaign.name }),
        })]))
        const withCode = (await api.post(`/store/carts/${cart.id}/promotions`, { promo_codes: ["WELCOME10"] }, store)).data.cart
        expect(withCode.discount_total).toBe(125)
        await ship(cart.id, seeded.shippingOptionId)
        await pay(cart.id)
        const done = (await complete(cart.id)).data
        expect(done.order.total).toBe(1125)
      })

      it("refuses an expired promotion code instead of accepting it with no discount", async () => {
        const day = 24 * 60 * 60 * 1000
        await api.post(
          "/admin/promotions",
          {
            code: "SUMMER25",
            type: "standard",
            status: "active",
            campaign: {
              name: "Summer",
              campaign_identifier: "summer",
              starts_at: new Date(Date.now() - 60 * day).toISOString(),
              ends_at: new Date(Date.now() - day).toISOString(),
            },
            application_method: { type: "percentage", target_type: "order", allocation: "across", value: 25, currency_code: "usd" },
          },
          admin,
        )
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        const refusal = await refused(api.post(`/store/carts/${cart.id}/promotions`, { promo_codes: ["SUMMER25"] }, store))
        expect(refusal.status).toBe(400)
        expect(refusal.data.message).toMatch(/SUMMER25 has expired/)
        expect((await api.get(`/store/carts/${cart.id}?fields=discount_total`, store)).data.cart.discount_total).toBe(0)
      })
    })

    describe("inventory", () => {
      it("refuses an oversold variant at add-to-cart and at checkout", async () => {
        const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
        const tooMany = await refused(api.post(`/store/carts/${cart.id}/line-items`, { variant_id: oak, quantity: STOCK + 1 }, store))
        expect(tooMany.status).toBe(400)

        // Two bags of two, three in stock: the first order takes the stock, the second is refused.
        const first = await bag([{ variant_id: oak, quantity: 2 }])
        const second = await bag([{ variant_id: oak, quantity: 2 }])
        for (const c of [first, second]) {
          await ship(c.id, seeded.shippingOptionId)
          await pay(c.id)
        }
        expect((await complete(first.id)).data.type).toBe("order")
        const oversold = await refused(complete(second.id))
        expect(oversold.status).toBeGreaterThanOrEqual(400)
        expect(await reservedFor(oakInventory)).toBe(2)
      })

      it("releases the reservation and the slot when the payment is declined", async () => {
        await api.post(`/admin/regions/${seeded.regionId}`, { payment_providers: [SYSTEM_PROVIDER_ID, DECLINE_PROVIDER_ID] }, admin)
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.whiteGloveOptionId)
        const slot = await firstSlot(cart.id)
        await api.post(`/store/carts/${cart.id}/delivery-slot`, { slot_id: slot.id }, store)
        await pay(cart.id, DECLINE_PROVIDER_ID)

        const declined = await complete(cart.id).catch((e: { response: { status: number; data: unknown } }) => e.response)
        expect(declined.data).not.toHaveProperty("order")
        expect(await reservedFor(oakInventory)).toBe(0)
        const [booking] = await bookingsFor(cart.id)
        expect(booking!.status).toBe("held")
        expect(new Date(booking!.expires_at!).getTime()).toBeGreaterThan(Date.now())

        // The shopper pays another way and the same bag, stock and slot go through.
        await pay(cart.id)
        expect((await complete(cart.id)).data.type).toBe("order")
        expect(await reservedFor(oakInventory)).toBe(1)
      })

      it("cancels an order whose authorisation was never captured, and releases its stock", async () => {
        const order = await placedOrder()
        expect(await reservedFor(oakInventory)).toBe(1)
        expect(await cancelExpiredAuthorizations(container)).toEqual([])
        const eightDays = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000)
        expect(await cancelExpiredAuthorizations(container, eightDays)).toEqual([order.id])
        expect(await reservedFor(oakInventory)).toBe(0)
        expect((await api.get(`/admin/orders/${order.id}?fields=status`, admin)).data.order.status).toBe("canceled")
      })

      it("gives a cancelled order's white-glove slot back", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.whiteGloveOptionId)
        const slot = await firstSlot(cart.id)
        await api.post(`/store/carts/${cart.id}/delivery-slot`, { slot_id: slot.id }, store)
        await pay(cart.id)
        const order = (await complete(cart.id)).data.order
        let booking: Booking | undefined
        for (let i = 0; i < 40 && !booking?.order_id; i++) {
          booking = (await bookingsFor(cart.id))[0]
          if (!booking?.order_id) await new Promise((r) => setTimeout(r, 250))
        }
        await api.post(`/admin/orders/${order.id}/cancel`, {}, admin)
        for (let i = 0; i < 40 && booking?.status !== "released"; i++) {
          booking = (await bookingsFor(cart.id))[0]
          if (booking?.status !== "released") await new Promise((r) => setTimeout(r, 250))
        }
        expect(booking?.status).toBe("released")
      })
    })

    describe("returns and exchanges", () => {
      async function fulfilled() {
        const order = await placedOrder()
        await api.post(
          `/admin/orders/${order.id}/fulfillments`,
          { location_id: seeded.stockLocationId, items: [{ id: order.items[0]!.id, quantity: 1 }] },
          admin,
        )
        return order
      }

      it("takes a return and puts the item back in stock", async () => {
        const order = await fulfilled()
        const itemId = order.items[0]!.id
        const { return: ret } = (await api.post("/admin/returns", { order_id: order.id, location_id: seeded.stockLocationId }, admin)).data
        await api.post(`/admin/returns/${ret.id}/request-items`, { items: [{ id: itemId, quantity: 1 }] }, admin)
        await api.post(`/admin/returns/${ret.id}/shipping-method`, { shipping_option_id: seeded.returnOptionId }, admin)
        await api.post(`/admin/returns/${ret.id}/request`, {}, admin)

        await api.post(`/admin/returns/${ret.id}/receive`, {}, admin)
        await api.post(`/admin/returns/${ret.id}/receive-items`, { items: [{ id: itemId, quantity: 1 }] }, admin)
        await api.post(`/admin/returns/${ret.id}/receive/confirm`, {}, admin)

        const received = (await api.get(`/admin/returns/${ret.id}?fields=status`, admin)).data.return
        expect(received.status).toBe("received")
        const level = (await api.get(`/admin/inventory-items/${oakInventory}/location-levels`, admin)).data.inventory_levels[0]
        expect(level.stocked_quantity).toBe(STOCK)
      })

      it("exchanges oiled oak for walnut", async () => {
        const order = await fulfilled()
        const { exchange } = (await api.post("/admin/exchanges", { order_id: order.id }, admin)).data
        await api.post(`/admin/exchanges/${exchange.id}/inbound/items`, { items: [{ id: order.items[0]!.id, quantity: 1 }] }, admin)
        await api.post(`/admin/exchanges/${exchange.id}/outbound/items`, { items: [{ variant_id: walnut, quantity: 1 }] }, admin)
        await api.post(`/admin/exchanges/${exchange.id}/request`, {}, admin)

        const after = (await api.get(`/admin/orders/${order.id}?fields=*items`, admin)).data.order
        expect(after.items.map((i: { variant_id: string }) => i.variant_id)).toEqual(expect.arrayContaining([oak, walnut]))
        const done = (await api.get(`/admin/exchanges/${exchange.id}?fields=canceled_at,additional_items.item.variant_id`, admin)).data.exchange
        expect(done.canceled_at).toBeNull()
        expect(done.additional_items.map((i: { item: { variant_id: string } }) => i.item.variant_id)).toEqual([walnut])
      })
    })

    describe("quotes", () => {
      it("quotes the design service as a draft order and converts it to an order", async () => {
        const { draft_order: draft } = (
          await api.post(
            "/admin/draft-orders",
            {
              email: "client@atelier.test",
              region_id: seeded.regionId,
              sales_channel_id: seeded.salesChannels.web,
              shipping_address: address("10001"),
              items: [{ title: "Design service: living room, two sessions", unit_price: 450, quantity: 1 }],
            },
            admin,
          )
        ).data
        expect(draft.status).toBe("draft")
        expect(draft.total).toBe(450)

        const { order } = (await api.post(`/admin/draft-orders/${draft.id}/convert-to-order`, {}, admin)).data
        expect(order.id).toBe(draft.id)
        expect(order.status).toBe("pending")
        const listed = (await api.get(`/admin/draft-orders?id=${draft.id}`, admin)).data.draft_orders
        expect(listed).toHaveLength(0)
      })
    })

    describe("material samples", () => {
      it("sells a sample beside a chair on the same checkout", async () => {
        const products = (await api.get(`/store/products?handle=${SAMPLES.handle}&fields=handle`, store)).data.products
        expect(products).toHaveLength(1)
        const cart = await bag([
          { variant_id: oak, quantity: 1 },
          { variant_id: sample, quantity: 2 },
        ])
        await ship(cart.id, seeded.shippingOptionId)
        await pay(cart.id)
        const done = (await complete(cart.id)).data
        expect(done.type).toBe("order")
        expect(done.order.total).toBe(1250 + 2 * SAMPLES.amount)
      })

      it("sells samples on their own", async () => {
        const cart = await bag([{ variant_id: sample, quantity: 1 }])
        await ship(cart.id, seeded.shippingOptionId)
        await pay(cart.id)
        expect((await complete(cart.id)).data.order.total).toBe(SAMPLES.amount)
      })

      it("seeds samples once", async () => {
        const again = await seedSamples(container, [{ materialOptions: ["oiled-oak"] }])
        expect(again.created).toBe(false)
      })
    })

    describe("sales channels (AUDIT F1)", () => {
      it("refuses a web-only variant in an app-channel bag", async () => {
        const app = { headers: { "x-publishable-api-key": seeded.publishableKeys.app } }
        const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, app)).data.cart
        expect(cart.sales_channel_id).toBe(seeded.salesChannels.app)
        const refusal = await refused(api.post(`/store/carts/${cart.id}/line-items`, { variant_id: oak, quantity: 1 }, app))
        expect(refusal.status).toBe(400)
        expect(refusal.data.message).toMatch(/not sold in this store/)
        const withItems = await refused(api.post("/store/carts", { region_id: seeded.regionId, items: [{ variant_id: oak, quantity: 1 }] }, app))
        expect(withItems.status).toBe(400)
      })
    })
  },
})
