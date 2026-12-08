// Restaurant ordering and the kitchen display (#130) against a real Medusa on
// a throwaway Postgres database: menu items with required and optional
// modifiers priced exactly, stock at the chosen kitchen, one kitchen ticket
// per order, staff transitions with versions and retries, two kitchens,
// pickup and delivery hand-over through Medusa fulfilment, rejected items
// with an order edit and refund, cancellation, notifications through the
// port, and the feature switched off.
//
// Payment uses Medusa's system provider; no Stripe, no real sends.
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateJwtToken, Modules } from "@medusajs/framework/utils"
import { beginOrderEditOrderWorkflow, cancelBeginOrderEditWorkflow } from "@medusajs/medusa/core-flows"
import { resolveBusinessProfile } from "@acme/app/business/capabilities"

import { createBagStore, type BagStoreOptions } from "../../../../packages/commerce/storefront/bag-store.ts"
import { createCheckoutStore } from "../../../../packages/commerce/storefront/checkout-store.ts"
import { createCommerceClient } from "../../../../packages/commerce/storefront/client.ts"
import { menuChoice, menuLineDetails, restaurantContext } from "../../../../packages/commerce/storefront/restaurant.ts"

import { NOTIFICATION_TABLE, type OutboxConnection } from "../../src/modules/business-notifications/outbox"
import { enqueueOrderEvent } from "../../src/modules/business-notifications/producers"

import { setKitchenNotifier, type KitchenNotification, type KitchenNotifier } from "../../src/modules/restaurant/notifications"
import type { Ticket, TicketEvent } from "../../src/modules/restaurant/service"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { restaurant } from "../../src/restaurant"
import { dropOrderKitchenClaims, holdKitchenStock, releaseKitchenStock } from "../../src/restaurant-stock"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { flushKitchenNotifications, kitchenOutboxNotifier } from "../../src/workflows/restaurant/kitchen-notifications"
import { restaurantCartMergeTransactionId } from "../../src/workflows/restaurant/merge-restaurant-cart"
import { createKitchenTicketWorkflow } from "../../src/workflows/restaurant/create-kitchen-ticket"
import { transitionKitchenTicket } from "../../src/workflows/restaurant/transition-kitchen-ticket"
import { address, adminSession, refused, type Api, type Headers } from "../helpers"

jest.setTimeout(240 * 1000)

const sent: KitchenNotification[] = []
let accepting = true
const capture: KitchenNotifier = {
  async notify(n) {
    if (!accepting) return false
    // The scheduled worker and the transition can offer the same event at
    // once. Match the production outbox's occurrence uniqueness. Different
    // event ids for one transition must still fail the assertions below.
    if (!sent.some((entry) => entry.event === n.event && entry.orderId === n.orderId && entry.occurrenceId === n.occurrenceId)) sent.push(n)
    return true
  },
}

medusaIntegrationTestRunner({
  env: { BUSINESS_INDUSTRY: "restaurant" },
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api
    let container: MedusaContainer
    let seeded: SeedResult
    let admin: Headers
    let store: Headers
    let uptown: string // restaurant location ids
    let downtown: string
    let downtownStock: string
    let burger: string // variant ids
    let lemonade: string
    let burgerInventory: string
    let lemonadeInventory: string
    let mods: Record<string, string>

    beforeAll(() => {
      process.env.BUSINESS_INDUSTRY = "restaurant"
      setKitchenNotifier(capture)
    })
    afterAll(() => setKitchenNotifier(null))

    beforeEach(async () => {
      process.env.BUSINESS_INDUSTRY = "restaurant"
      delete process.env.BUSINESS_DISABLE
      sent.length = 0
      accepting = true
      container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }

      // A second kitchen: its own Medusa stock location on the web channel.
      const stock = (await api.post("/admin/stock-locations", { name: "Downtown kitchen" }, admin)).data.stock_location
      downtownStock = stock.id
      await api.post(`/admin/stock-locations/${stock.id}/sales-channels`, { add: [seeded.salesChannels.web] }, admin)

      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = async (title: string, handle: string, amount: number) =>
        (
          await api.post(
            "/admin/products",
            {
              title,
              handle,
              status: "published",
              shipping_profile_id: profile!.id,
              options: [{ title: "Size", values: ["Regular"] }],
              variants: [{ title: "Regular", sku: handle.toUpperCase(), manage_inventory: true, options: { Size: "Regular" }, prices: [{ currency_code: "usd", amount }] }],
              sales_channels: [{ id: seeded.salesChannels.web }],
            },
            admin,
          )
        ).data.product
      const burgerProduct = await product("Smash burger", "smash-burger", 12.99)
      const lemonadeProduct = await product("Lemonade", "lemonade", 3.5)
      burger = burgerProduct.variants[0].id
      lemonade = lemonadeProduct.variants[0].id
      const stockFor = async (productId: string, variantId: string, levels: [string, number][]) => {
        const variant = (await api.get(`/admin/products/${productId}/variants/${variantId}?fields=*inventory_items`, admin)).data.variant
        const itemId = variant.inventory_items[0].inventory_item_id as string
        for (const [location, qty] of levels) await api.post(`/admin/inventory-items/${itemId}/location-levels`, { location_id: location, stocked_quantity: qty }, admin)
        return itemId
      }
      // Burgers are made uptown only; lemonade in both kitchens.
      burgerInventory = await stockFor(burgerProduct.id, burger, [[seeded.stockLocationId, 5], [downtownStock, 0]])
      lemonadeInventory = await stockFor(lemonadeProduct.id, lemonade, [[seeded.stockLocationId, 20], [downtownStock, 20]])

      const config = (
        await api.post(
          "/admin/restaurant/menu-items",
          {
            product_id: burgerProduct.id,
            prep_minutes: 12,
            groups: [
              { name: "Patties", min_select: 1, max_select: 1, modifiers: [{ name: "Single", prices: {} }, { name: "Double", prices: { usd: 350 } }] },
              {
                name: "Extras",
                min_select: 0,
                max_select: 2,
                modifiers: [{ name: "Cheese", prices: { usd: 125 } }, { name: "Bacon", prices: { usd: 199 } }, { name: "Egg", prices: { usd: 100 } }],
              },
            ],
          },
          admin,
        )
      ).data
      mods = Object.fromEntries(config.modifiers.map((m: { name: string; id: string }) => [m.name, m.id]))
      await api.post("/admin/restaurant/menu-items", { product_id: lemonadeProduct.id, groups: [] }, admin)

      uptown = (await api.post("/admin/restaurant/locations", { stock_location_id: seeded.stockLocationId, name: "Uptown", fulfillment_modes: ["pickup", "curbside", "delivery", "dine_in"], default_prep_minutes: 10 }, admin)).data.location.id
      downtown = (await api.post("/admin/restaurant/locations", { stock_location_id: downtownStock, name: "Downtown", fulfillment_modes: ["pickup", "takeout"] }, admin)).data.location.id
    })

    type Line = { variant_id: string; quantity?: number; modifiers?: string[]; note?: string }

    async function bag(lines: Line[], context: { location_id: string; fulfillment_mode: string; handoff_detail?: string }) {
      const cart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@kitchen.test" }, store)).data.cart
      for (const line of lines) await api.post(`/store/carts/${cart.id}/menu-items`, { quantity: 1, modifiers: [], ...line }, store)
      await api.post(`/store/carts/${cart.id}`, { shipping_address: address("10001") }, store)
      await api.post(`/store/carts/${cart.id}/restaurant`, context, store)
      await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: seeded.shippingOptionId }, store)
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
      return cart.id as string
    }

    async function ticketFor(orderId: string): Promise<Ticket> {
      for (let i = 0; i < 80; i++) {
        const [ticket] = (await restaurant(container).listKitchenTickets({ order_id: orderId })) as unknown as Ticket[]
        if (ticket) return ticket
        await new Promise((r) => setTimeout(r, 250))
      }
      throw new Error(`no kitchen ticket for ${orderId}`)
    }

    async function placed(lines: Line[], context = { location_id: uptown, fulfillment_mode: "pickup" }) {
      const cartId = await bag(lines, context)
      const done = (await api.post(`/store/carts/${cartId}/complete`, {}, store)).data
      expect(done.type).toBe("order")
      const ticket = await ticketFor(done.order.id)
      await settled(cartId)
      return { cartId, order: done.order, ticket }
    }

    // After the ticket, its workflow moves the reservations to the kitchen and drops the checkout's stock claim.
    async function settled(cartId: string) {
      for (let i = 0; i < 80 && (await restaurant(container).listKitchenStockHolds({ cart_id: cartId })).length; i++) await new Promise((r) => setTimeout(r, 250))
    }

    const move = (ticketId: string, body: Record<string, unknown>) => api.post(`/admin/kitchen/tickets/${ticketId}/transitions`, body, admin)
    let seq = 0
    const rid = () => `req-${Date.now()}-${seq++}`

    async function walk(ticketId: string, actions: string[]) {
      let version = (await api.get(`/admin/kitchen/tickets/${ticketId}`, admin)).data.ticket.version
      for (const action of actions) version = (await move(ticketId, { action, expected_version: version, request_id: rid() })).data.ticket.version
      return version as number
    }

    const reservedAt = async (inventoryItemId: string, location: string) =>
      ((await api.get(`/admin/reservations?inventory_item_id[]=${inventoryItemId}`, admin)).data.reservations as { quantity: number; location_id: string }[])
        .filter((r) => r.location_id === location)
        .reduce((sum, r) => sum + r.quantity, 0)

    describe("guest-to-existing-account restaurant bag", () => {
      async function customerSession(): Promise<Headers> {
        const email = "signed-in@kitchen.test"
        const customer = await container.resolve(Modules.CUSTOMER).createCustomers({ email, has_account: true })
        const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
          provider_identities: [{ provider: "emailpass", entity_id: email }],
          app_metadata: { customer_id: customer.id },
        })
        const { jwtSecret } = container.resolve("configModule").projectConfig.http
        const token = generateJwtToken(
          { actor_id: customer.id, actor_type: "customer", auth_identity_id: identity.id, app_metadata: { customer_id: customer.id } },
          { secret: jwtSecret as string, expiresIn: "1h" },
        )
        return { headers: { ...store.headers, authorization: `Bearer ${token}` } }
      }

      const merge = (id: string, auth: Headers) => api.post("/store/identity/cart", { cart_id: id }, auth)
      const current = (id: string) => container.resolve(Modules.CART).retrieveCart(id, { relations: ["items"] })

      it("transfers the whole first bag and keeps distinct same-variant choices and note on a repeated merge", async () => {
        const auth = await customerSession()
        const target = await bag([{ variant_id: burger, modifiers: [mods.Single!, mods.Cheese!], note: "cut in half" }], { location_id: uptown, fulfillment_mode: "pickup" })
        const source = await bag([{ variant_id: burger, modifiers: [mods.Double!, mods.Bacon!], note: "no salt" }], { location_id: uptown, fulfillment_mode: "pickup" })

        const transferred = (await merge(target, auth)).data.cart
        expect(transferred.id).toBe(target)
        expect(transferred.items[0].metadata.restaurant.note).toBe("cut in half")
        expect(transferred.metadata.restaurant.location_id).toBe(uptown)

        const concurrent = await Promise.all([merge(source, auth), merge(source, auth)])
        for (const response of concurrent) {
          const result = response.data.cart
          expect(result.id).toBe(target)
          expect(result.items).toHaveLength(2)
          expect(result.items).toEqual(expect.arrayContaining([
            expect.objectContaining({ variant_id: burger, quantity: 1, unit_price: 14.24, metadata: { restaurant: expect.objectContaining({ note: "cut in half" }) } }),
            expect.objectContaining({ variant_id: burger, quantity: 1, unit_price: 18.48, metadata: { restaurant: expect.objectContaining({ note: "no salt" }) } }),
          ]))
        }
        expect((await current(source)).items).toHaveLength(0)
        expect(await reservedAt(burgerInventory, seeded.stockLocationId)).toBe(0)
      })

      it("refuses to change either bag when the source uses another kitchen", async () => {
        const auth = await customerSession()
        const target = await bag([{ variant_id: lemonade }], { location_id: uptown, fulfillment_mode: "pickup" })
        const source = await bag([{ variant_id: lemonade }], { location_id: downtown, fulfillment_mode: "pickup" })
        await merge(target, auth)
        const before = await Promise.all([current(target), current(source)])
        expect((await refused(merge(source, auth))).data.message).toMatch(/guest bag was kept/)
        expect(await Promise.all([current(target), current(source)])).toEqual(before)
      })

      it("does not reprice or move an item when the saved menu price changed", async () => {
        const auth = await customerSession()
        const context = { location_id: uptown, fulfillment_mode: "pickup" }
        const target = await bag([{ variant_id: lemonade }], context)
        const source = await bag([{ variant_id: burger, modifiers: [mods.Single!, mods.Cheese!] }], context)
        await merge(target, auth)
        const before = await Promise.all([current(target), current(source)])
        await restaurant(container).updateModifiers({ id: mods.Cheese!, prices: { usd: 300 } })
        expect((await refused(merge(source, auth))).data.message).toMatch(/menu changed/)
        expect(await Promise.all([current(target), current(source)])).toEqual(before)
      })

      it("does not move bags while a storefront operation already holds a cart lock", async () => {
        const auth = await customerSession()
        const context = { location_id: uptown, fulfillment_mode: "pickup" }
        const target = await bag([{ variant_id: lemonade }], context)
        const source = await bag([{ variant_id: lemonade }], context)
        await merge(target, auth)
        const before = await Promise.all([current(target), current(source)])
        const lock = container.resolve(Modules.LOCKING)
        const ownerId = "restaurant-test-inflight-operation"
        await lock.acquire(target, { ownerId, expire: 30 })
        try {
          expect((await refused(merge(source, auth))).data.message).toMatch(/being updated/)
          expect(await Promise.all([current(target), current(source)])).toEqual(before)
        } finally {
          await lock.release(target, { ownerId })
        }
        expect((await merge(source, auth)).data.cart.items[0].quantity).toBe(2)
        expect((await current(source)).items).toHaveLength(0)
      })

      it("does not start a duplicate add when a previous workflow checkpoint is still active", async () => {
        const auth = await customerSession()
        const context = { location_id: uptown, fulfillment_mode: "pickup" }
        const target = await bag([{ variant_id: lemonade }], context)
        const source = await bag([{ variant_id: lemonade }], context)
        await merge(target, auth)
        const before = await Promise.all([current(target), current(source)])
        const transactionId = restaurantCartMergeTransactionId(source)
        const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
        await db.raw(
          "insert into workflow_execution (id, workflow_id, transaction_id, run_id, state) values (?, ?, ?, ?, ?)",
          ["wf_exec_restaurant_previous", "merge-restaurant-cart", transactionId, "previous-test-run", "invoking"]
        )
        try {
          expect((await refused(merge(source, auth))).data.message).toMatch(/previous bag move/)
          expect(await Promise.all([current(target), current(source)])).toEqual(before)
        } finally {
          await db.raw("delete from workflow_execution where transaction_id = ?", [transactionId])
        }
        expect((await merge(source, auth)).data.cart.items[0].quantity).toBe(2)
        expect((await current(source)).items).toHaveLength(0)
      })

      it("rolls back the destination if source cleanup fails, then retries without duplicate quantities", async () => {
        const auth = await customerSession()
        const target = await bag([{ variant_id: lemonade, note: "same" }], { location_id: uptown, fulfillment_mode: "pickup" })
        const source = await bag([{ variant_id: lemonade, note: "same" }], { location_id: uptown, fulfillment_mode: "pickup" })
        await merge(target, auth)
        const before = await Promise.all([current(target), current(source)])
        const sourceLine = before[1].items?.[0]?.id
        if (!sourceLine) throw Error("expected a source line for the cleanup fault")
        expect(sourceLine).toMatch(/^cali_[a-zA-Z0-9]+$/)
        const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
        await db.raw(`CREATE FUNCTION restaurant_test_refuse_line_cleanup() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN
            IF OLD.id = TG_ARGV[0] AND OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
              PERFORM pg_sleep(0.2);
              RAISE EXCEPTION 'temporary restaurant test source cleanup failure';
            END IF;
            RETURN NEW;
          END $$`)
        await db.raw(`CREATE TRIGGER restaurant_test_refuse_line_cleanup BEFORE UPDATE ON cart_line_item FOR EACH ROW EXECUTE FUNCTION restaurant_test_refuse_line_cleanup('${sourceLine}')`)
        try {
          expect((await refused(merge(source, auth))).status).toBeGreaterThanOrEqual(400)
        } finally {
          await db.raw("DROP TRIGGER restaurant_test_refuse_line_cleanup ON cart_line_item")
          await db.raw("DROP FUNCTION restaurant_test_refuse_line_cleanup()")
        }
        const after = await Promise.all([current(target), current(source)])
        const quantities = (c: Awaited<ReturnType<typeof current>>) => (c.items ?? []).map(({ id, quantity, unit_price, metadata }) => ({ id, quantity, unit_price, metadata }))
        expect(after.map(quantities)).toEqual(before.map(quantities))
        for (let attempt = 0; attempt < 2; attempt++) {
          const result = (await merge(source, auth)).data.cart
          expect(result.items).toHaveLength(1)
          expect(result.items[0]).toMatchObject({ variant_id: lemonade, quantity: 2, unit_price: 3.5 })
        }
        expect((await current(source)).items).toHaveLength(0)
      })
    })

    describe("scheduled pickup", () => {
      const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()

      it("rejects malformed, unsupported and unrealistic requests without changing the bag", async () => {
        const cartId = await bag([{ variant_id: burger, modifiers: [mods.Single!] }], { location_id: uptown, fulfillment_mode: "pickup" })
        const route = `/store/carts/${cartId}/restaurant`
        const invalid = [
          ["pickup", "2026-02-30T12:00:00.000Z", /valid pickup time/],
          ["pickup", inMinutes(2), /too soon/],
          ["pickup", inMinutes(25 * 60), /24 hours/],
          ["delivery", inMinutes(60), /only be scheduled for pickup/],
        ] as const
        for (const [fulfillment_mode, scheduled_for, message] of invalid) {
          const error = await refused(api.post(route, { location_id: uptown, fulfillment_mode, scheduled_for }, store))
          expect(error.data.message).toMatch(message)
        }
        const unchanged = await container.resolve(Modules.CART).retrieveCart(cartId)
        expect(unchanged.metadata?.restaurant).toEqual({ location_id: uptown, fulfillment_mode: "pickup" })
      })

      it("revalidates the longest item prep before placing the order", async () => {
        const cartId = await bag([{ variant_id: burger, modifiers: [mods.Single!] }], { location_id: uptown, fulfillment_mode: "pickup" })
        // Uptown's base prep is 10m, while the burger needs 12m.
        const when = inMinutes(11)
        await api.post(`/store/carts/${cartId}/restaurant`, { location_id: uptown, fulfillment_mode: "pickup", scheduled_for: when }, store)
        const error = await refused(api.post(`/store/carts/${cartId}/complete`, {}, store))
        expect(error.data.message).toMatch(/too soon/)
        const cart = await container.resolve(Modules.CART).retrieveCart(cartId)
        expect(cart.completed_at).toBeFalsy()
        expect(await reservedAt(burgerInventory, seeded.stockLocationId)).toBe(0)
      })

      it("carries the shopper's scheduled time into one kitchen ticket, queues prep and releases it when due", async () => {
        const cartId = await bag([{ variant_id: burger, modifiers: [mods.Single!, mods.Cheese!] }], { location_id: uptown, fulfillment_mode: "pickup" })
        const requested = inMinutes(60)
        const client = createCommerceClient({ baseUrl: rawApi.defaults.baseURL as string, publishableKey: seeded.publishableKeys.web })
        await client.cart.setRestaurant(cartId, { location_id: uptown, fulfillment_mode: "pickup", scheduled_for: requested })
        const done = (await api.post(`/store/carts/${cartId}/complete`, {}, store)).data
        expect(done.type).toBe("order")
        const ticket = await ticketFor(done.order.id)
        const due = new Date(Date.parse(requested) - 12 * 60_000)
        expect(ticket.promised_at?.toISOString()).toBe(requested)
        expect(ticket.prep_not_before?.toISOString()).toBe(due.toISOString())
        expect((await client.cart.kitchenStatus(cartId))?.scheduled_for).toBe(requested)
        const accepted = (await move(ticket.id, { action: "accept", expected_version: 0, request_id: rid() })).data.ticket
        expect(accepted.allowed_actions).not.toContain("start")
        const denied = await refused(move(ticket.id, { action: "start", expected_version: accepted.version, request_id: rid() }))
        expect(denied.data.message).toMatch(/prep is not due/i)
        const unchanged = (await api.get(`/admin/kitchen/tickets/${ticket.id}`, admin)).data.ticket
        expect(unchanged).toMatchObject({ status: "accepted", version: accepted.version, timestamps: { prep_not_before: due.toISOString() } })

        // The production transition uses the current wall-clock time for HTTP.
        // Supply the due instant to the internal clock seam without waiting an hour.
        const started = await transitionKitchenTicket(container, {
          ticket_id: ticket.id, action: "start", expected_version: accepted.version, request_id: rid(), now: due,
        })
        expect(started.ticket.status).toBe("preparing")
        expect(started.ticket.preparing_at?.toISOString()).toBe(due.toISOString())
        expect(await reservedAt(burgerInventory, seeded.stockLocationId)).toBe(1)
      })
    })

    describe("menu and checkout", () => {
      it("lists the menu with required groups, choice prices and what each kitchen has sold out", async () => {
        const menu = (await api.get(`/store/restaurant/menu?location_id=${downtown}`, store)).data
        const burgerItem = menu.items.find((i: { sold_out_variant_ids: string[]; modifier_groups: unknown[] }) => i.modifier_groups.length)
        expect(burgerItem.prep_minutes).toBe(12)
        expect(burgerItem.sold_out_variant_ids).toEqual([burger])
        expect(burgerItem.modifier_groups.map((g: { name: string; required: boolean }) => [g.name, g.required])).toEqual([["Patties", true], ["Extras", false]])
        expect(burgerItem.modifier_groups[1].modifiers.map((m: { name: string; price_minor: number }) => [m.name, m.price_minor])).toEqual([["Cheese", 125], ["Bacon", 199], ["Egg", 100]])
        const up = (await api.get(`/store/restaurant/menu?location_id=${uptown}`, store)).data
        expect(up.items.every((i: { sold_out_variant_ids: string[] }) => i.sold_out_variant_ids.length === 0)).toBe(true)
        expect((await api.get("/store/restaurant/locations", store)).data.locations.map((l: { name: string }) => l.name)).toEqual(["Downtown", "Uptown"])
      })

      it("takes the same customer bag and checkout stores from menu choices to pickup and an exact cancelled-order refund", async () => {
        const client = createCommerceClient({ baseUrl: rawApi.defaults.baseURL as string, publishableKey: seeded.publishableKeys.web })
        const memory = new Map<string, string>()
        const storage: BagStoreOptions["storage"] = {
          getItem: (key) => memory.get(key) ?? null,
          setItem: (key, value) => void memory.set(key, value),
          removeItem: (key) => void memory.delete(key),
        }
        const bagStore = createBagStore({ client: async () => client, storage })
        const checkoutStore = createCheckoutStore({ client: async () => client, bag: bagStore, storage })
        const locations = await client.restaurant.locations()
        expect(locations.map(({ name }) => name)).toEqual(["Downtown", "Uptown"])
        const { menu, products } = await client.restaurant.menu(uptown)
        expect(menu.currency_code).toBe("usd")
        const product = products.find(({ variants }) => variants?.some(({ id }) => id === burger))!
        expect(product.title).toBe("Smash burger")
        expect(product.variants?.find(({ id }) => id === burger)?.calculated_price?.calculated_amount).toBe(12.99)
        const row = menu.items.find(({ product_id }) => product_id === product.id)!
        const pickup = restaurantContext(menu.location, "pickup", "")!

        async function submit(quantity: number) {
          const choice = menuChoice(row, [burger], burger, quantity, [mods.Double!, mods.Cheese!, mods.Bacon!])!
          expect(await bagStore.getState().addMenuItem(pickup, choice)).toBe(true)
          const { cartId, cart } = bagStore.getState()
          expect(cartId).toBeTruthy()
          expect(cart?.metadata?.restaurant).toEqual(pickup)
          expect(cart?.items?.[0]).toMatchObject({ variant_id: burger, unit_price: 19.73, quantity })
          expect(menuLineDetails(cart?.items?.[0]?.metadata)?.names).toEqual(["Double", "Cheese", "Bacon"])
          expect(await checkoutStore.getState().submitAddress("restaurant-e2e@example.test", { ...address("10001"), province: "us-ny" })).toBe(true)
          expect(await checkoutStore.getState().chooseShipping(seeded.shippingOptionId)).toBe(true)
          expect(await checkoutStore.getState().startPayment(SYSTEM_PROVIDER_ID)).toBe(true)
          expect(await checkoutStore.getState().place()).toBe(true)
          expect(bagStore.getState().cartId).toBeNull()
          const order = checkoutStore.getState().order!
          expect(order.total).toBe(Number((19.73 * quantity).toFixed(2)))
          const ticket = await ticketFor(order.id)
          await settled(cartId!)
          return { cartId: cartId!, order, ticket }
        }

        const pickupOrder = await submit(2)
        expect(await reservedAt(burgerInventory, seeded.stockLocationId)).toBe(2)
        await Promise.all([1, 2].map(() => createKitchenTicketWorkflow(container).run({ input: { order_id: pickupOrder.order.id } })))
        expect(await restaurant(container).listKitchenTickets({ order_id: pickupOrder.order.id })).toHaveLength(1)
        expect((await client.cart.kitchenStatus(pickupOrder.cartId))?.status).toBe("received")
        await walk(pickupOrder.ticket.id, ["accept", "start", "ready"])
        expect((await client.cart.kitchenStatus(pickupOrder.cartId))?.status_text).toBe("Ready for pickup")
        await walk(pickupOrder.ticket.id, ["handoff"])
        expect(await client.cart.kitchenStatus(pickupOrder.cartId)).toMatchObject({ status: "handed_off", handed_off_at: expect.any(String) })
        expect(sent.filter((event) => event.orderId === pickupOrder.order.id).map((event) => event.event)).toEqual(["order_accepted", "ready_for_pickup"])

        checkoutStore.getState().reset()
        const cancelled = await submit(1)
        const payment = (await api.get(`/admin/orders/${cancelled.order.id}?fields=*payment_collections.payments`, admin)).data.order.payment_collections[0].payments[0]
        await api.post(`/admin/payments/${payment.id}/capture`, {}, admin)
        const version = await walk(cancelled.ticket.id, ["accept", "start"])
        const cancel = { action: "cancel", expected_version: version, request_id: rid(), reason: "Kitchen unavailable" }
        await move(cancelled.ticket.id, cancel)
        await move(cancelled.ticket.id, cancel)
        const after = (await api.get(`/admin/orders/${cancelled.order.id}?fields=status,*payment_collections.payments.refunds`, admin)).data.order
        expect(after.status).toBe("canceled")
        expect(after.payment_collections[0].payments[0].refunds.map((refund: { amount: number }) => refund.amount)).toEqual([19.73])
        expect((await client.cart.kitchenStatus(cancelled.cartId))?.status).toBe("cancelled")
      })

      it("prices required and optional modifiers exactly and reserves the stock at the chosen kitchen", async () => {
        const { order, ticket } = await placed([
          { variant_id: burger, quantity: 2, modifiers: [mods.Bacon!, mods.Double!, mods.Cheese!], note: "no onions" },
          { variant_id: lemonade, quantity: 1 },
        ])
        const burgerLine = order.items.find((i: { variant_id: string }) => i.variant_id === burger)
        // 12.99 + 3.50 + 1.25 + 1.99 = 19.73 each, two of them; lemonade 3.50.
        expect(burgerLine.unit_price).toBe(19.73)
        expect(order.item_total).toBe(42.96)
        expect(order.total).toBe(42.96)
        expect(burgerLine.metadata.restaurant.modifiers.map((m: { name: string }) => m.name)).toEqual(["Double", "Cheese", "Bacon"])
        expect(await reservedAt(burgerInventory, seeded.stockLocationId)).toBe(2)

        const view = (await api.get(`/admin/kitchen/tickets/${ticket.id}`, admin)).data.ticket
        expect(view.status).toBe("received")
        expect(view.items.find((i: { title: string }) => i.title.startsWith("Smash burger"))).toMatchObject({
          quantity: 2,
          note: "no onions",
          modifiers: [{ group: "Patties", name: "Double" }, { group: "Extras", name: "Cheese" }, { group: "Extras", name: "Bacon" }],
        })
        // Promised: received plus the longest preparation (12 minutes for the burger).
        expect(new Date(view.timestamps.promised_at).getTime() - new Date(view.timestamps.received_at).getTime()).toBe(12 * 60_000)
      })

      it("refuses a bag that skips a required choice, takes too many, or picks a sold-out choice", async () => {
        const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
        const add = (modifiers: string[]) => refused(api.post(`/store/carts/${cart.id}/menu-items`, { variant_id: burger, modifiers }, store))
        expect((await add([mods.Cheese!])).data.message).toBe("Choose Patties.")
        expect((await add([mods.Single!, mods.Cheese!, mods.Bacon!, mods.Egg!])).data.message).toBe("Choose at most 2 for Extras.")
        await api.post(`/admin/restaurant/modifiers/${mods.Egg}`, { is_available: false }, admin)
        expect((await add([mods.Single!, mods.Egg!])).data.message).toBe("Egg is sold out. Choose something else.")
      })

      it("refuses restaurant cart writes outside the cart channel or the signed-in owner", async () => {
        const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
        const wrongChannel = { headers: { "x-publishable-api-key": seeded.publishableKeys.app } }
        const choose = { location_id: uptown, fulfillment_mode: "pickup" }
        const add = { variant_id: lemonade, quantity: 1 }
        for (const [route, body] of [["restaurant", choose], ["menu-items", add]] as const) {
          expect((await refused(api.post(`/store/carts/${cart.id}/${route}`, body, wrongChannel))).status).toBe(404)
        }
        const owner = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "owner@kitchen.test", has_account: true })
        await container.resolve(Modules.CART).updateCarts(cart.id, { customer_id: owner.id })
        for (const [route, body] of [["restaurant", choose], ["menu-items", add]] as const) {
          expect((await refused(api.post(`/store/carts/${cart.id}/${route}`, body, store))).status).toBe(404)
        }
        const unchanged = await container.resolve(Modules.CART).retrieveCart(cart.id, { relations: ["items"] })
        expect(unchanged.metadata?.restaurant).toBeUndefined()
        expect(unchanged.items).toHaveLength(0)
      })

      it("keeps menu items out of the plain add-to-cart route and their choices fixed once priced", async () => {
        const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
        const plain = await refused(api.post(`/store/carts/${cart.id}/line-items`, { variant_id: burger, quantity: 1 }, store))
        expect(plain.data.message).toBe("Add Smash burger from the menu with its choices.")
        const forged = await refused(
          api.post(`/store/carts/${cart.id}/line-items`, { variant_id: burger, quantity: 1, metadata: { restaurant: { v: 1, modifiers: [], base_minor: 1299 } } }, store),
        )
        expect(forged.status).toBe(400)

        const added = (await api.post(`/store/carts/${cart.id}/menu-items`, { variant_id: burger, modifiers: [mods.Single!] }, store)).data.cart
        const line = added.items[0]
        expect(added).toMatchObject({ id: cart.id, region_id: seeded.regionId, currency_code: "usd", subtotal: 12.99 })
        expect(line).toMatchObject({
          variant_id: burger, quantity: 1, unit_price: 12.99,
          metadata: { restaurant: { v: 1, modifiers: [{ name: "Single" }] } },
        })
        const tamper = await refused(api.post(`/store/carts/${cart.id}/line-items/${line.id}`, { quantity: 1, metadata: { restaurant: { v: 1, modifiers: [], base_minor: 1 } } }, store))
        expect(tamper.data.message).toBe("To change the choices, remove the item and add it again from the menu.")
        // A quantity change keeps the menu price.
        const more = (await api.post(`/store/carts/${cart.id}/line-items/${line.id}`, { quantity: 3 }, store)).data.cart
        expect(more.items[0].unit_price).toBe(12.99)
      })

      it("refuses checkout when the menu changed, the kitchen is sold out or paused, or no kitchen was chosen", async () => {
        // Price of a choice changed after it was added.
        const changed = await bag([{ variant_id: burger, modifiers: [mods.Double!] }], { location_id: uptown, fulfillment_mode: "pickup" })
        const groups = (await api.get("/admin/restaurant/menu-items", admin)).data
        await restaurant(container).updateModifiers({ id: mods.Double!, prices: { usd: 400 } })
        expect((await refused(api.post(`/store/carts/${changed}/complete`, {}, store))).data.message).toBe(
          "The menu changed for Smash burger. Remove it and add it again to see the current price.",
        )
        expect(groups.modifiers.length).toBe(5)
        await restaurant(container).updateModifiers({ id: mods.Double!, prices: { usd: 350 } })

        // Downtown has no burgers.
        const soldOut = await bag([{ variant_id: burger, modifiers: [mods.Single!] }], { location_id: downtown, fulfillment_mode: "pickup" })
        expect((await refused(api.post(`/store/carts/${soldOut}/complete`, {}, store))).data.message).toBe("Smash burger is sold out at this location.")

        // Uptown pauses between the shopper choosing it and paying.
        const paused = await bag([{ variant_id: lemonade }], { location_id: uptown, fulfillment_mode: "pickup" })
        await api.post(`/admin/restaurant/locations/${uptown}`, { accepting_orders: false }, admin)
        expect((await refused(api.post(`/store/carts/${paused}/complete`, {}, store))).data.message).toBe("Uptown is not taking orders right now.")
        await api.post(`/admin/restaurant/locations/${uptown}`, { accepting_orders: true }, admin)

        // A mode the kitchen does not offer, and dine-in without a table.
        const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
        expect((await refused(api.post(`/store/carts/${cart.id}/restaurant`, { location_id: downtown, fulfillment_mode: "delivery" }, store))).data.message).toBe(
          "Downtown does not offer delivery.",
        )
        expect((await refused(api.post(`/store/carts/${cart.id}/restaurant`, { location_id: uptown, fulfillment_mode: "dine_in" }, store))).data.message).toBe(
          "Add your table number.",
        )

        // Menu items but no kitchen chosen.
        const none = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@kitchen.test" }, store)).data.cart
        await api.post(`/store/carts/${none.id}/menu-items`, { variant_id: lemonade }, store)
        await api.post(`/store/carts/${none.id}`, { shipping_address: address("10001") }, store)
        await api.post(`/store/carts/${none.id}/shipping-methods`, { option_id: seeded.shippingOptionId }, store)
        const collection = (await api.post("/store/payment-collections", { cart_id: none.id }, store)).data.payment_collection
        await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
        expect((await refused(api.post(`/store/carts/${none.id}/complete`, {}, store))).data.message).toBe("Choose a location and how you'll get your order.")
      })

      it("sells a kitchen's last unit to one of two checkouts at once and refuses the other", async () => {
        // One lemonade left downtown; uptown has plenty, so Medusa could reserve the
        // loser's unit uptown and the kitchen ticket would then move it downtown.
        await container.resolve(Modules.INVENTORY).updateInventoryLevels([{ inventory_item_id: lemonadeInventory, location_id: downtownStock, stocked_quantity: 1 }])
        const context = { location_id: downtown, fulfillment_mode: "pickup" }
        const carts = [await bag([{ variant_id: lemonade }], context), await bag([{ variant_id: lemonade }], context)]
        const results = await Promise.allSettled(carts.map((id) => api.post(`/store/carts/${id}/complete`, {}, store)))
        const won = results.flatMap((r) => (r.status === "fulfilled" && r.value.data.type === "order" ? [r.value.data.order] : []))
        const lost = results.flatMap((r) => (r.status === "rejected" ? [(r.reason as { response?: { data?: { message?: string } } }).response?.data?.message] : []))
        expect(won).toHaveLength(1)
        expect(lost).toEqual(["Lemonade is sold out at this location."])
        await ticketFor(won[0].id)
        await Promise.all(carts.map(settled))
        expect(await reservedAt(lemonadeInventory, downtownStock)).toBe(1)
        expect(await reservedAt(lemonadeInventory, seeded.stockLocationId)).toBe(0)
        // The winner's claim went with the move; the loser never kept one.
        expect(await restaurant(container).listKitchenStockHolds({})).toEqual([])
      })

      it("counts a checkout's claim on the kitchen until its reservations reach the kitchen", async () => {
        await container.resolve(Modules.INVENTORY).updateInventoryLevels([{ inventory_item_id: lemonadeInventory, location_id: downtownStock, stocked_quantity: 2 }])
        const one = [{ variant_id: lemonade, quantity: 1 }]
        const first = await holdKitchenStock(container, "cart_claim_a", downtownStock, one)
        // A retried checkout replaces its own claim instead of adding to it.
        const retried = await holdKitchenStock(container, "cart_claim_a", downtownStock, one)
        expect(await restaurant(container).listKitchenStockHolds({ id: first })).toEqual([])
        await holdKitchenStock(container, "cart_claim_b", downtownStock, one)
        await expect(holdKitchenStock(container, "cart_claim_c", downtownStock, one)).rejects.toThrow("Lemonade is sold out at this location.")
        await expect(holdKitchenStock(container, "cart_claim_c", downtownStock, [{ variant_id: burger, quantity: 1 }])).rejects.toThrow("Smash burger is sold out at this location.")
        // A failed checkout's claim is released and the unit sells again.
        await releaseKitchenStock(container, retried)
        expect(await holdKitchenStock(container, "cart_claim_c", downtownStock, one)).toHaveLength(1)
        // An abandoned claim stops counting when it expires.
        const holds = (await restaurant(container).listKitchenStockHolds({ stock_location_id: downtownStock })) as unknown as { id: string }[]
        await restaurant(container).updateKitchenStockHolds(holds.map((h) => ({ id: h.id, expires_at: new Date(Date.now() - 1000) })))
        expect(await holdKitchenStock(container, "cart_claim_d", downtownStock, [{ variant_id: lemonade, quantity: 2 }])).toHaveLength(1)
        // An order cancelled before its ticket moved its stock drops its checkout's claim.
        const { cartId, order } = await placed([{ variant_id: lemonade }])
        await holdKitchenStock(container, cartId, seeded.stockLocationId, one)
        await dropOrderKitchenClaims(container, order.id)
        expect(await restaurant(container).listKitchenStockHolds({ cart_id: cartId })).toEqual([])
      })
    })

    describe("kitchen queue", () => {
      it("receives each order once, however often order.placed is delivered", async () => {
        const { order, ticket } = await placed([{ variant_id: lemonade }])
        const again = await Promise.all([1, 2, 3].map(() => createKitchenTicketWorkflow(container).run({ input: { order_id: order.id } })))
        expect(again.map((r) => r.result.ticket?.id)).toEqual([ticket.id, ticket.id, ticket.id])
        expect(await restaurant(container).listKitchenTickets({ order_id: order.id })).toHaveLength(1)
        expect(await restaurant(container).listKitchenTicketItems({ ticket_id: ticket.id })).toHaveLength(1)
      })

      it("progresses through valid states with timestamps, refusing invalid ones, and tells the customer", async () => {
        const { cartId, order, ticket } = await placed([{ variant_id: lemonade }])
        expect((await refused(move(ticket.id, { action: "handoff", expected_version: 0, request_id: rid() }))).data.message).toBe(
          "A received order cannot be handed off.",
        )
        const status = async () => (await api.get(`/store/carts/${cartId}/kitchen-status`, store)).data.kitchen
        expect((await status()).status_text).toBe("Order received")

        await walk(ticket.id, ["accept", "start"])
        expect((await status()).status_text).toBe("Being prepared")
        await walk(ticket.id, ["ready"])
        expect((await status()).status_text).toBe("Ready for pickup")
        await walk(ticket.id, ["handoff"])
        const done = await status()
        expect(done.status_text).toBe("Picked up")
        expect(done.handed_off_at).toBeTruthy()

        const view = (await api.get(`/admin/kitchen/tickets/${ticket.id}`, admin)).data
        expect(view.ticket.allowed_actions).toEqual([])
        for (const key of ["accepted_at", "preparing_at", "ready_at", "handed_off_at"]) expect(view.ticket.timestamps[key]).toBeTruthy()
        expect(view.events.map((e: { action: string }) => e.action)).toEqual(["receive", "accept", "start", "ready", "handoff"])

        // Pickup hand-over is a delivered Medusa fulfilment from the kitchen's location.
        const fulfilled = (await api.get(`/admin/orders/${order.id}?fields=fulfillment_status,*fulfillments`, admin)).data.order
        expect(fulfilled.fulfillment_status).toBe("delivered")
        expect(fulfilled.fulfillments).toHaveLength(1)
        expect(fulfilled.fulfillments[0].location_id).toBe(seeded.stockLocationId)

        expect(sent.map((n) => [n.event, n.orderId])).toEqual([
          ["order_accepted", order.id],
          ["ready_for_pickup", order.id],
        ])
        expect(new Set(sent.map((n) => n.occurrenceId)).size).toBe(2)
      })

      it("refuses a stale screen and lets exactly one of two concurrent taps win", async () => {
        const { ticket } = await placed([{ variant_id: lemonade }])
        const results = await Promise.all(
          ["accept", "reject"].map((action) => move(ticket.id, { action, expected_version: 0, request_id: rid() }).then((r) => r.status, (e) => e.response.status)),
        )
        expect(results.sort()).toEqual([200, 409])
        const stale = await refused(move(ticket.id, { action: "start", expected_version: 0, request_id: rid() }))
        expect(stale.status).toBe(409)
        expect(stale.data.message).toBe("This order changed on another screen. Refresh to see the latest.")
        // The refusal carries the ticket as it is now, so the screen redraws without another request.
        expect(stale.data.ticket.version).toBe(1)
      })

      it("applies a retried request once (offline tablet catching up)", async () => {
        const { ticket } = await placed([{ variant_id: lemonade }])
        const request_id = rid()
        const first = (await move(ticket.id, { action: "accept", expected_version: 0, request_id })).data
        const retry = (await move(ticket.id, { action: "accept", expected_version: 0, request_id })).data
        expect(first.replayed).toBe(false)
        expect(retry.replayed).toBe(true)
        expect(retry.ticket.version).toBe(first.ticket.version)
        const events = (await restaurant(container).listKitchenTicketEvents({ ticket_id: ticket.id })) as unknown as TicketEvent[]
        expect(events.filter((e) => e.action === "accept")).toHaveLength(1)
        expect(sent.filter((n) => n.event === "order_accepted")).toHaveLength(1)
      })

      it("keeps notifications pending while the port is down and delivers them once on recovery", async () => {
        accepting = false
        const { ticket } = await placed([{ variant_id: lemonade }])
        await walk(ticket.id, ["accept"])
        expect(sent).toHaveLength(0)
        accepting = true
        // The scheduled worker may do the recovery before this flush runs.
        await flushKitchenNotifications(container, { ticket_id: ticket.id })
        expect(sent.map((n) => n.event)).toEqual(["order_accepted"])
        expect(await flushKitchenNotifications(container, { ticket_id: ticket.id })).toBe(0)
      })

      it("uses the production outbox once for kitchen acceptance and ready pickup, never for placement", async () => {
        const oldCapture = process.env.BUSINESS_NOTIFICATION_CAPTURE_ENABLED
        process.env.BUSINESS_NOTIFICATION_CAPTURE_ENABLED = "true"
        setKitchenNotifier(null)
        try {
          const { ticket, order } = await placed([{ variant_id: lemonade }])
          const db = container.resolve<OutboxConnection>(ContainerRegistrationKeys.PG_CONNECTION)
          const records = async () => (await db.raw(
            `select event, occurrence_id from ${NOTIFICATION_TABLE} where subject_id = ? order by created_at`,
            [order.id],
          )).rows
          expect(await enqueueOrderEvent(container, db, { event: "order_accepted", orderId: order.id, occurrenceId: order.id })).toBeUndefined()
          expect(await records()).toEqual([])
          const request_id = rid()
          await move(ticket.id, { action: "accept", expected_version: 0, request_id })
          await move(ticket.id, { action: "accept", expected_version: 0, request_id })
          await move(ticket.id, { action: "start", expected_version: 1, request_id: rid() })
          await move(ticket.id, { action: "ready", expected_version: 2, request_id: rid() })
          const initial = await records()
          expect(initial.map((row) => row.event)).toEqual(["order_accepted", "ready_for_pickup"])
          const accepted = initial[0]!
          const port = kitchenOutboxNotifier(() => db)
          const occurrence = { event: "order_accepted", orderId: order.id, occurrenceId: String(accepted.occurrence_id), customerId: null, displayId: null } as const
          expect(await Promise.all([port.notify(occurrence), port.notify(occurrence)])).toEqual([true, true])
          expect(await records()).toEqual(initial)
          expect(await flushKitchenNotifications(container, { ticket_id: ticket.id })).toBe(0)
        } finally {
          setKitchenNotifier(capture)
          if (oldCapture === undefined) delete process.env.BUSINESS_NOTIFICATION_CAPTURE_ENABLED
          else process.env.BUSINESS_NOTIFICATION_CAPTURE_ENABLED = oldCapture
        }
      })

      it("keeps two kitchens' queues apart and limits staff to their kitchens", async () => {
        const up = await placed([{ variant_id: lemonade }])
        const down = await placed([{ variant_id: lemonade }], { location_id: downtown, fulfillment_mode: "takeout" })
        const queue = async (id: string, headers = admin) => (await api.get(`/admin/kitchen/locations/${id}/tickets`, headers)).data.tickets.map((t: { id: string }) => t.id)
        expect(await queue(uptown)).toEqual([up.ticket.id])
        expect(await queue(downtown)).toEqual([down.ticket.id])
        // Each order's stock is held at the kitchen that makes it.
        expect(await reservedAt(lemonadeInventory, seeded.stockLocationId)).toBe(1)
        expect(await reservedAt(lemonadeInventory, downtownStock)).toBe(1)

        const downtownStaff = await adminSession(container, "line-cook@kitchen.test")
        const users = await container.resolve(Modules.USER).listUsers({ email: "line-cook@kitchen.test" })
        await container.resolve(Modules.USER).updateUsers({ id: users[0]!.id, metadata: { kitchen_location_ids: [downtown] } })
        expect(await queue(downtown, downtownStaff)).toEqual([down.ticket.id])
        expect((await refused(api.get(`/admin/kitchen/locations/${uptown}/tickets`, downtownStaff))).status).toBe(404)
        expect((await refused(api.post(`/admin/kitchen/tickets/${up.ticket.id}/transitions`, { action: "accept", expected_version: 0 }, downtownStaff))).status).toBe(404)
        expect((await api.get("/admin/restaurant/locations", downtownStaff)).data.locations.map((l: { id: string }) => l.id)).toEqual([downtown])
      })
    })

    describe("hand-over, rejections and cancellation", () => {
      it("ships a delivery order at hand-over and tells the customer it is on its way", async () => {
        const { order, ticket } = await placed([{ variant_id: lemonade }], { location_id: uptown, fulfillment_mode: "delivery" })
        await walk(ticket.id, ["accept", "start", "ready", "handoff"])
        const shipped = (await api.get(`/admin/orders/${order.id}?fields=fulfillment_status,*fulfillments`, admin)).data.order
        expect(shipped.fulfillment_status).toBe("shipped")
        expect(shipped.fulfillments[0].shipped_at).toBeTruthy()
        expect(sent.map((n) => n.event)).toEqual(["order_accepted", "out_for_delivery"])
      })

      it("removes a rejected item from the order and refunds exactly its price", async () => {
        const { order, ticket } = await placed([
          { variant_id: burger, modifiers: [mods.Single!, mods.Cheese!] },
          { variant_id: lemonade, quantity: 2 },
        ])
        expect(order.total).toBe(21.24) // 12.99 + 1.25 + 2 × 3.50
        const payment = (await api.get(`/admin/orders/${order.id}?fields=*payment_collections.payments`, admin)).data.order.payment_collections[0].payments[0]
        await api.post(`/admin/payments/${payment.id}/capture`, {}, admin)

        const view = (await api.get(`/admin/kitchen/tickets/${ticket.id}`, admin)).data.ticket
        const lemonadeItem = view.items.find((i: { title: string }) => i.title.startsWith("Lemonade"))
        await walk(ticket.id, ["accept"])
        const rejected = (await move(ticket.id, { action: "reject_items", expected_version: 1, request_id: rid(), item_ids: [lemonadeItem.id], reason: "Out of lemons" })).data.ticket
        expect(rejected.status).toBe("accepted")
        expect(rejected.items.find((i: { id: string }) => i.id === lemonadeItem.id)).toMatchObject({ status: "rejected", rejected_reason: "Out of lemons" })

        const after = (await api.get(`/admin/orders/${order.id}?fields=total,*payment_collections.payments.refunds`, admin)).data.order
        expect(after.total).toBe(14.24)
        const refunds = after.payment_collections[0].payments[0].refunds.map((r: { amount: number }) => r.amount)
        expect(refunds).toEqual([7])

        // Rejecting the last item is a whole-order decision.
        const burgerItem = view.items.find((i: { title: string }) => i.title.startsWith("Smash burger"))
        expect((await refused(move(ticket.id, { action: "reject_items", expected_version: 2, request_id: rid(), item_ids: [burgerItem.id] }))).data.message).toBe(
          "Cancel the whole order instead.",
        )
        // Pickup then fulfils only what was made.
        await walk(ticket.id, ["start", "ready", "handoff"])
        const fulfilled = (await api.get(`/admin/orders/${order.id}?fields=fulfillment_status`, admin)).data.order
        expect(fulfilled.fulfillment_status).toBe("delivered")
      })

      it("retries a rejected item whose refund failed without leaving an order edit open or refunding twice", async () => {
        const { order, ticket } = await placed([
          { variant_id: burger, modifiers: [mods.Single!] },
          { variant_id: lemonade, quantity: 2 },
        ])
        const payment = (await api.get(`/admin/orders/${order.id}?fields=*payment_collections.payments`, admin)).data.order.payment_collections[0].payments[0]
        await api.post(`/admin/payments/${payment.id}/capture`, {}, admin)
        const view = (await api.get(`/admin/kitchen/tickets/${ticket.id}`, admin)).data.ticket
        const lemonadeItem = view.items.find((i: { title: string }) => i.title.startsWith("Lemonade"))
        await walk(ticket.id, ["accept"])

        // The payment provider is down for the first attempt: the order edit is confirmed, the refund is not.
        const payments = container.resolve(Modules.PAYMENT)
        const down = jest.spyOn(payments, "refundPayment").mockRejectedValueOnce(new Error("Payment provider unavailable"))
        const body = { action: "reject_items", expected_version: 1, request_id: rid(), item_ids: [lemonadeItem.id], reason: "Out of lemons" }
        try {
          expect((await refused(move(ticket.id, body))).status).toBeGreaterThanOrEqual(500)
        } finally {
          down.mockRestore()
        }
        const unchanged = (await api.get(`/admin/kitchen/tickets/${ticket.id}`, admin)).data.ticket
        expect(unchanged).toMatchObject({ version: 1, status: "accepted" })
        expect(unchanged.items.find((i: { id: string }) => i.id === lemonadeItem.id).status).toBe("active")

        // The tablet sends the same tap again once the provider is back.
        const retried = (await move(ticket.id, body)).data
        expect(retried.replayed).toBe(false)
        expect(retried.ticket.items.find((i: { id: string }) => i.id === lemonadeItem.id)).toMatchObject({ status: "rejected", rejected_reason: "Out of lemons" })

        const after = (await api.get(`/admin/orders/${order.id}?fields=total,*payment_collections.payments.refunds`, admin)).data.order
        expect(after.total).toBe(12.99)
        expect(after.payment_collections[0].payments[0].refunds.map((r: { amount: number }) => r.amount)).toEqual([7])
        expect(await container.resolve(Modules.ORDER).listOrderChanges({ order_id: order.id, status: ["pending", "requested"] })).toEqual([])
        // The remaining food is still handed over.
        await walk(ticket.id, ["start", "ready", "handoff"])
        expect((await api.get(`/admin/orders/${order.id}?fields=fulfillment_status`, admin)).data.order.fulfillment_status).toBe("delivered")
      })

      it("leaves no order edit open when the edit itself fails, so the tap can be retried", async () => {
        const { order, ticket } = await placed([
          { variant_id: burger, modifiers: [mods.Single!] },
          { variant_id: lemonade },
        ])
        const view = (await api.get(`/admin/kitchen/tickets/${ticket.id}`, admin)).data.ticket
        const lemonadeItem = view.items.find((i: { title: string }) => i.title.startsWith("Lemonade"))
        await walk(ticket.id, ["accept"])

        const orders = container.resolve(Modules.ORDER)
        const broken = jest.spyOn(orders, "confirmOrderChange").mockRejectedValueOnce(new Error("Database hiccup"))
        const body = { action: "reject_items", expected_version: 1, request_id: rid(), item_ids: [lemonadeItem.id] }
        try {
          expect((await refused(move(ticket.id, body))).status).toBeGreaterThanOrEqual(500)
        } finally {
          broken.mockRestore()
        }
        expect(await orders.listOrderChanges({ order_id: order.id, status: ["pending", "requested"] })).toEqual([])

        const retried = (await move(ticket.id, body)).data.ticket
        expect(retried.items.find((i: { id: string }) => i.id === lemonadeItem.id).status).toBe("rejected")
        expect((await api.get(`/admin/orders/${order.id}?fields=total`, admin)).data.order.total).toBe(12.99)
      })

      it("clears its own order edit left open by a crashed attempt, but never a staff member's edit", async () => {
        const { order, ticket } = await placed([
          { variant_id: burger, modifiers: [mods.Single!] },
          { variant_id: lemonade },
        ])
        const view = (await api.get(`/admin/kitchen/tickets/${ticket.id}`, admin)).data.ticket
        const lemonadeItem = view.items.find((i: { title: string }) => i.title.startsWith("Lemonade"))
        await walk(ticket.id, ["accept"])
        const orders = container.resolve(Modules.ORDER)
        const openEdits = async () => (await orders.listOrderChanges({ order_id: order.id, status: ["pending", "requested"] })) as { description?: string | null }[]

        // Someone in Medusa Admin is editing the order: the kitchen does not discard their work.
        await beginOrderEditOrderWorkflow(container).run({ input: { order_id: order.id, description: "Customer asked for extra napkins" } })
        const body = { action: "reject_items", expected_version: 1, request_id: rid(), item_ids: [lemonadeItem.id] }
        expect((await refused(move(ticket.id, body))).status).toBeGreaterThanOrEqual(400)
        expect((await openEdits()).map((c) => c.description)).toEqual(["Customer asked for extra napkins"])
        await cancelBeginOrderEditWorkflow(container).run({ input: { order_id: order.id } })

        // A kitchen edit begun by a process that died before it finished is replaced.
        await beginOrderEditOrderWorkflow(container).run({ input: { order_id: order.id, description: "Kitchen rejected items" } })
        const retried = (await move(ticket.id, body)).data.ticket
        expect(retried.items.find((i: { id: string }) => i.id === lemonadeItem.id).status).toBe("rejected")
        expect(await openEdits()).toEqual([])
        expect((await api.get(`/admin/orders/${order.id}?fields=total`, admin)).data.order.total).toBe(12.99)
      })

      it("rejecting a new order cancels it in Medusa and releases its stock", async () => {
        const { order, ticket } = await placed([{ variant_id: burger, modifiers: [mods.Single!] }])
        expect(await reservedAt(burgerInventory, seeded.stockLocationId)).toBe(1)
        await move(ticket.id, { action: "reject", expected_version: 0, request_id: rid(), reason: "Kitchen closing" })
        expect((await api.get(`/admin/orders/${order.id}?fields=status`, admin)).data.order.status).toBe("canceled")
        expect(await reservedAt(burgerInventory, seeded.stockLocationId)).toBe(0)
        const view = (await api.get(`/admin/kitchen/tickets/${ticket.id}`, admin)).data.ticket
        expect(view).toMatchObject({ status: "rejected", reason: "Kitchen closing" })
      })

      it("cancelling an accepted, paid order refunds the capture", async () => {
        const { order, ticket } = await placed([{ variant_id: lemonade }])
        const payment = (await api.get(`/admin/orders/${order.id}?fields=*payment_collections.payments`, admin)).data.order.payment_collections[0].payments[0]
        await api.post(`/admin/payments/${payment.id}/capture`, {}, admin)
        const version = await walk(ticket.id, ["accept", "start"])
        await move(ticket.id, { action: "cancel", expected_version: version, request_id: rid(), reason: "Fryer down" })
        const after = (await api.get(`/admin/orders/${order.id}?fields=status,*payment_collections.payments.refunds`, admin)).data.order
        expect(after.status).toBe("canceled")
        expect(after.payment_collections[0].payments[0].refunds.map((r: { amount: number }) => r.amount)).toEqual([3.5])
      })

      it("takes an order cancelled in Medusa Admin off the kitchen queue", async () => {
        const { order, ticket } = await placed([{ variant_id: lemonade }])
        await walk(ticket.id, ["accept"])
        await api.post(`/admin/orders/${order.id}/cancel`, {}, admin)
        let status = ""
        for (let i = 0; i < 40 && status !== "cancelled"; i++) {
          status = ((await restaurant(container).listKitchenTickets({ id: ticket.id })) as unknown as Ticket[])[0]!.status
          if (status !== "cancelled") await new Promise((r) => setTimeout(r, 250))
        }
        expect(status).toBe("cancelled")
        expect((await api.get(`/admin/kitchen/locations/${uptown}/tickets`, admin)).data.tickets).toEqual([])
      })
    })

    describe("feature off", () => {
      // The second case is the shared resolver's own switch: BUSINESS_DISABLE=kitchen
      // on a restaurant is a valid profile on every surface (Payload, web and native
      // read the same resolveBusinessProfile), and Medusa turns the kitchen off with it.
      it.each([
        ["a furniture deployment", { BUSINESS_INDUSTRY: "furniture" }],
        ["a restaurant with BUSINESS_DISABLE=kitchen", { BUSINESS_INDUSTRY: "restaurant", BUSINESS_DISABLE: "kitchen" }],
      ])("answers 404 on every restaurant route and sends ordinary orders to no kitchen for %s", async (_, env: Record<string, string>) => {
        Object.assign(process.env, env)
        const profile = resolveBusinessProfile({ industry: process.env.BUSINESS_INDUSTRY, disable: process.env.BUSINESS_DISABLE })
        expect(profile.modules).not.toContain("kitchen")
        const cart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@kitchen.test" }, store)).data.cart
        for (const request of [
          api.get(`/store/restaurant/menu?location_id=${uptown}`, store),
          api.get("/store/restaurant/locations", store),
          api.post(`/store/carts/${cart.id}/menu-items`, { variant_id: lemonade }, store),
          api.post(`/store/carts/${cart.id}/restaurant`, { location_id: uptown, fulfillment_mode: "pickup" }, store),
          api.get(`/admin/kitchen/locations/${uptown}/tickets`, admin),
          api.get("/admin/restaurant/locations", admin),
        ]) {
          expect((await refused(request)).status).toBe(404)
        }
        // The product sells as an ordinary product through Medusa's own route, and no ticket is made.
        await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: lemonade, quantity: 1 }, store)
        await api.post(`/store/carts/${cart.id}`, { shipping_address: address("10001") }, store)
        await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: seeded.shippingOptionId }, store)
        const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
        await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
        const order = (await api.post(`/store/carts/${cart.id}/complete`, {}, store)).data.order
        expect(order.total).toBe(3.5)
        const { result } = await createKitchenTicketWorkflow(container).run({ input: { order_id: order.id } })
        expect(result.ticket).toBeNull()
        expect(await restaurant(container).listKitchenTickets({})).toHaveLength(0)
      })
    })
  },
})
