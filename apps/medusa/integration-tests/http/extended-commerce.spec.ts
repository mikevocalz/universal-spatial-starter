// Extended commerce on Medusa core, against a real Medusa on a throwaway
// Postgres database (medusaIntegrationTestRunner): two stock locations with
// showroom and curbside pickup, gift cards and store credit on Medusa's
// credit lines, refunds and exchanges with their amounts, bundles as
// inventory kits, and downloads and gift cards sold as products. Every order
// here is placed through the Store API the storefront uses, paid with
// Medusa's system provider (no Stripe key).
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { generateJwtToken, Modules } from "@medusajs/framework/utils"

import { grantOrder } from "../../src/digital"
import { BETTER_AUTH_PROVIDER } from "../../src/modules/better-auth/service"
import type { Pickup } from "../../src/modules/pickup/service"
import { advancePickup, pickups } from "../../src/pickup"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, STORE, type SeedResult } from "../../src/scripts/seed"
import { storeCredit } from "../../src/store-credit"
import { address, adminSession, refused, type Api, type Headers } from "../helpers"

jest.setTimeout(180 * 1000)

const DECLINE_PROVIDER_ID = "pp_decline_decline"
const WAREHOUSE_STOCK = 3

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string): Promise<T> {
  for (let i = 0; i < 80; i++) {
    const value = await read()
    if (done(value)) return value
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`timed out waiting for ${what}`)
}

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
    let ottoman: string
    let oakItem: string
    let walnutItem: string

    async function product(title: string, handle: string, variants: { title: string; sku: string; amount: number; inventory_items?: { inventory_item_id: string; required_quantity: number }[] }[]) {
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const created = (
        await api.post(
          "/admin/products",
          {
            title,
            handle,
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Material", values: variants.map((v) => v.title) }],
            variants: variants.map((v) => ({
              title: v.title,
              sku: v.sku,
              manage_inventory: true,
              options: { Material: v.title },
              prices: [{ currency_code: "usd", amount: v.amount }],
              ...(v.inventory_items ? { inventory_items: v.inventory_items } : {}),
            })),
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      const ids: Record<string, { variant: string; item: string }> = {}
      for (const v of created.variants as { id: string; title: string }[]) {
        const variant = (await api.get(`/admin/products/${created.id}/variants/${v.id}?fields=*inventory_items`, admin)).data.variant
        ids[v.title] = { variant: v.id, item: variant.inventory_items[0]?.inventory_item_id }
      }
      return ids
    }

    const stock = (itemId: string, locationId: string, stocked_quantity: number) =>
      api.post(`/admin/inventory-items/${itemId}/location-levels`, { location_id: locationId, stocked_quantity }, admin)
    const restock = (itemId: string, locationId: string, stocked_quantity: number) =>
      api.post(`/admin/inventory-items/${itemId}/location-levels/${locationId}`, { stocked_quantity }, admin)

    beforeEach(async () => {
      container = getContainer()
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
      const chair = await product("Oslo lounge chair", "oslo-lounge-chair", [
        { title: "Oiled oak", sku: "OSLO-OAK", amount: 1250 },
        { title: "Walnut", sku: "OSLO-WALNUT", amount: 1250 },
      ])
      oak = chair["Oiled oak"]!.variant
      walnut = chair["Walnut"]!.variant
      oakItem = chair["Oiled oak"]!.item
      walnutItem = chair["Walnut"]!.item
      for (const item of [oakItem, walnutItem]) await stock(item, seeded.stockLocationId, WAREHOUSE_STOCK)
      // The showroom holds two oak chairs and no walnut.
      await stock(oakItem, seeded.showroomLocationId, 2)
      const foot = await product("Oslo ottoman", "oslo-ottoman", [{ title: "Oiled oak", sku: "OSLO-OTTOMAN-OAK", amount: 400 }])
      ottoman = foot["Oiled oak"]!.variant
      await stock(foot["Oiled oak"]!.item, seeded.stockLocationId, WAREHOUSE_STOCK)
    })

    async function bag(items: { variant_id: string; quantity: number }[], headers = store) {
      let cart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@atelier.test" }, headers)).data.cart
      for (const item of items) cart = (await api.post(`/store/carts/${cart.id}/line-items`, item, headers)).data.cart
      cart = (await api.post(`/store/carts/${cart.id}`, { shipping_address: address("10001") }, headers)).data.cart
      return cart as { id: string }
    }
    const ship = (cartId: string, optionId: string, data?: Record<string, unknown>, headers = store) =>
      api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: optionId, ...(data ? { data } : {}) }, headers)
    async function pay(cartId: string, provider = SYSTEM_PROVIDER_ID, headers = store) {
      const collection = (await api.post("/store/payment-collections", { cart_id: cartId }, headers)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: provider }, headers)
    }
    const complete = (cartId: string, headers = store) => api.post(`/store/carts/${cartId}/complete`, {}, headers)
    const cartTotals = async (cartId: string) =>
      (await api.get(`/store/carts/${cartId}?fields=total,credit_line_total,*credit_lines`, store)).data.cart as { total: number; credit_line_total: number; credit_lines: { reference_id: string; amount: number }[] }

    const reservations = async (itemId: string) =>
      (await api.get(`/admin/reservations?inventory_item_id[]=${itemId}`, admin)).data.reservations as { id: string; quantity: number; location_id: string; line_item_id: string }[]
    const level = async (itemId: string, locationId: string) =>
      ((await api.get(`/admin/inventory-items/${itemId}/location-levels`, admin)).data.inventory_levels as { location_id: string; stocked_quantity: number; reserved_quantity: number }[]).find(
        (l) => l.location_id === locationId,
      )
    const pickupFor = async (orderId: string): Promise<Pickup> =>
      (await until(async () => ((await pickups(container).listPickupOrders({ order_id: orderId })))[0], Boolean, `pickup record for ${orderId}`))!
    const ledger = () => storeCredit(container)

    async function customer(email: string) {
      const created = await container.resolve(Modules.CUSTOMER).createCustomers({ email, has_account: true })
      const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
        provider_identities: [{ provider: BETTER_AUTH_PROVIDER, entity_id: `ba_${created.id}` }],
        app_metadata: { customer_id: created.id },
      })
      const { jwtSecret } = container.resolve("configModule").projectConfig.http
      const token = generateJwtToken(
        { actor_id: created.id, actor_type: "customer", auth_identity_id: identity.id, app_metadata: { customer_id: created.id } },
        { secret: jwtSecret as string, expiresIn: "1h" },
      )
      return { id: created.id, headers: { headers: { ...store.headers, authorization: `Bearer ${token}` } } }
    }

    describe("multi-location inventory and pickup", () => {
      it("offers showroom and curbside pickup beside delivery", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        const options = (await api.get(`/store/shipping-options?cart_id=${cart.id}`, store)).data.shipping_options as { id: string; type: { code: string } }[]
        expect(options.map((o) => o.id)).toEqual(expect.arrayContaining([seeded.shippingOptionId, seeded.pickupOptionId, seeded.curbsideOptionId]))
        expect(options.find((o) => o.id === seeded.curbsideOptionId)?.type.code).toBe("curbside")
      })

      it("reserves a pickup order at the showroom and hands it over from there", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.pickupOptionId)
        await pay(cart.id)
        const order = (await complete(cart.id)).data.order
        expect(order.shipping_total).toBe(0)

        const pickup = await pickupFor(order.id)
        expect(pickup).toMatchObject({ mode: "pickup", status: "preparing", location_id: seeded.showroomLocationId, needs_transfer: false })
        const held = await until(() => reservations(oakItem), (r) => r.length === 1 && r[0]!.location_id === seeded.showroomLocationId, "showroom reservation")
        expect(held[0]!.quantity).toBe(1)
        expect(await level(oakItem, seeded.stockLocationId)).toMatchObject({ stocked_quantity: WAREHOUSE_STOCK, reserved_quantity: 0 })
        expect(await level(oakItem, seeded.showroomLocationId)).toMatchObject({ stocked_quantity: 2, reserved_quantity: 1 })

        // The desk sees it, marks it ready, and hands it over.
        const queue = (await api.get("/admin/pickups", admin)).data.pickups as { id: string; order: { display_id: number } }[]
        expect(queue.map((p) => p.id)).toEqual([pickup.id])
        expect(queue[0]!.order.display_id).toBe(order.display_id)
        const early = await refused(api.post(`/admin/pickups/${pickup.id}/status`, { action: "collected" }, admin))
        expect(early.data.message).toMatch(/Mark the order ready/)
        expect((await api.post(`/admin/pickups/${pickup.id}/status`, { action: "ready" }, admin)).data.pickup.status).toBe("ready")
        const handed = (await api.post(`/admin/pickups/${pickup.id}/status`, { action: "collected" }, admin)).data.pickup
        expect(handed.status).toBe("collected")
        // A second press changes nothing: one fulfilment, stock taken once.
        expect((await api.post(`/admin/pickups/${pickup.id}/status`, { action: "collected" }, admin)).data.pickup.status).toBe("collected")

        const after = (await api.get(`/admin/orders/${order.id}?fields=fulfillment_status,*fulfillments`, admin)).data.order
        expect(after.fulfillment_status).toBe("delivered")
        expect(after.fulfillments).toHaveLength(1)
        expect(after.fulfillments[0].location_id).toBe(seeded.showroomLocationId)
        expect(await level(oakItem, seeded.showroomLocationId)).toMatchObject({ stocked_quantity: 1, reserved_quantity: 0 })
        expect(await level(oakItem, seeded.stockLocationId)).toMatchObject({ stocked_quantity: WAREHOUSE_STOCK, reserved_quantity: 0 })
        expect(await reservations(oakItem)).toHaveLength(0)
      })

      it("refuses pickup of a piece the showroom does not hold, and leaves no reservation", async () => {
        const cart = await bag([{ variant_id: walnut, quantity: 1 }])
        await ship(cart.id, seeded.pickupOptionId)
        await pay(cart.id)
        const refusal = await refused(complete(cart.id))
        expect(refusal.data.message).toMatch(new RegExp(`not in stock at ${STORE.showroom.name}`))
        expect(await reservations(walnutItem)).toHaveLength(0)
        // Delivery from the warehouse still works for the same bag.
        await ship(cart.id, seeded.shippingOptionId)
        expect((await complete(cart.id)).data.type).toBe("order")
      })

      it("needs the car for curbside, and lets only the customer say they have arrived", async () => {
        const shopper = await customer("ada@atelier.test")
        const cart = await bag([{ variant_id: oak, quantity: 1 }], shopper.headers)
        const missing = await refused(ship(cart.id, seeded.curbsideOptionId, undefined, shopper.headers))
        expect(missing.status).toBe(400)
        expect(missing.data.message).toMatch(/Describe your car/)
        await ship(cart.id, seeded.curbsideOptionId, { vehicle: "  grey Volvo   estate, ABC 1234 " }, shopper.headers)
        await pay(cart.id, SYSTEM_PROVIDER_ID, shopper.headers)
        const order = (await complete(cart.id, shopper.headers)).data.order
        expect((await api.get(`/admin/orders/${order.id}?fields=customer_id`, admin)).data.order.customer_id).toBe(shopper.id)

        const pickup = await pickupFor(order.id)
        expect(pickup).toMatchObject({ mode: "curbside", vehicle: "grey Volvo estate, ABC 1234" })

        const other = await customer("bo@atelier.test")
        expect((await refused(api.get(`/store/identity/orders/${order.id}/pickup`, other.headers))).status).toBe(404)
        expect((await refused(api.post(`/store/identity/orders/${order.id}/pickup/arrived`, {}, store))).status).toBe(401)

        const mine = (await api.get(`/store/identity/orders/${order.id}/pickup`, shopper.headers)).data.pickup
        expect(mine).toMatchObject({ status: "preparing", mode: "curbside", location: { name: STORE.showroom.name } })
        expect(mine).not.toHaveProperty("needs_transfer")
        const arrived = (await api.post(`/store/identity/orders/${order.id}/pickup/arrived`, {}, shopper.headers)).data.pickup
        expect(arrived.status).toBe("arrived")
        expect(arrived.arrived_at).toBeTruthy()
        expect((await api.post(`/store/identity/orders/${order.id}/pickup/arrived`, {}, shopper.headers)).data.pickup.arrived_at).toBe(arrived.arrived_at)
        expect((await api.post(`/admin/pickups/${pickup.id}/status`, { action: "collected" }, admin)).data.pickup.status).toBe("collected")
      })

      it("holds the handover until stock reserved elsewhere is transferred to the showroom", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.pickupOptionId)
        await pay(cart.id)
        const order = (await complete(cart.id)).data.order
        const pickup = await pickupFor(order.id)
        const [reservation] = await until(() => reservations(oakItem), (r) => r[0]?.location_id === seeded.showroomLocationId, "showroom reservation")

        // The reservation ends up at the warehouse and the showroom sells its last chairs elsewhere.
        await api.post(`/admin/reservations/${reservation!.id}`, { location_id: seeded.stockLocationId }, admin)
        await restock(oakItem, seeded.showroomLocationId, 0)
        expect((await api.post(`/admin/pickups/${pickup.id}/assign-stock`, {}, admin)).data.pickup.needs_transfer).toBe(true)
        await api.post(`/admin/pickups/${pickup.id}/status`, { action: "ready" }, admin)
        const blocked = await refused(api.post(`/admin/pickups/${pickup.id}/status`, { action: "collected" }, admin))
        expect(blocked.data.message).toMatch(/Transfer this order's stock/)
        expect(await level(oakItem, seeded.stockLocationId)).toMatchObject({ stocked_quantity: WAREHOUSE_STOCK, reserved_quantity: 1 })

        // A chair arrives at the showroom: the reservation follows it and the handover goes through.
        await restock(oakItem, seeded.showroomLocationId, 1)
        expect((await api.post(`/admin/pickups/${pickup.id}/assign-stock`, {}, admin)).data.pickup.needs_transfer).toBe(false)
        expect((await api.post(`/admin/pickups/${pickup.id}/status`, { action: "collected" }, admin)).data.pickup.status).toBe("collected")
        expect(await level(oakItem, seeded.showroomLocationId)).toMatchObject({ stocked_quantity: 0, reserved_quantity: 0 })
        expect(await level(oakItem, seeded.stockLocationId)).toMatchObject({ stocked_quantity: WAREHOUSE_STOCK, reserved_quantity: 0 })
      })

      it("takes a cancelled pickup off the queue and frees the showroom stock", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 2 }])
        await ship(cart.id, seeded.pickupOptionId)
        await pay(cart.id)
        const order = (await complete(cart.id)).data.order
        const pickup = await pickupFor(order.id)
        await until(() => reservations(oakItem), (r) => r.every((x) => x.location_id === seeded.showroomLocationId) && r.length > 0, "showroom reservation")
        await api.post(`/admin/orders/${order.id}/cancel`, {}, admin)
        await until(async () => ((await pickups(container).listPickupOrders({ id: pickup.id })))[0]!.status, (s) => s === "canceled", "cancelled pickup")
        expect(await level(oakItem, seeded.showroomLocationId)).toMatchObject({ stocked_quantity: 2, reserved_quantity: 0 })
        await expect(advancePickup(container, pickup.id, "ready")).rejects.toThrow(/cancelled/)
      })
    })

    describe("gift cards and store credit", () => {
      const issue = async (amount: number) => (await api.post("/admin/gift-cards", { amount }, admin)).data as { gift_card: { id: string; balance: number; code_last4: string }; code: string }

      it("issues a gift card whose code is shown once and stored only as a hash", async () => {
        const { gift_card, code } = await issue(500)
        expect(code).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/)
        expect(gift_card).toMatchObject({ balance: 500, code_last4: code.slice(-4) })
        expect(gift_card).not.toHaveProperty("code_hash")
        const [stored] = await ledger().listCreditAccounts({ id: gift_card.id })
        expect(JSON.stringify(stored)).not.toContain(code.replace(/-/g, ""))
        const listed = (await api.get("/admin/gift-cards", admin)).data.gift_cards
        expect(listed.map((g: { id: string }) => g.id)).toEqual([gift_card.id])
        expect((await refused(api.post("/admin/gift-cards", { amount: -5 }, admin))).status).toBe(400)
      })

      it("pays part of a bag with a gift card, and refuses a second bag that would spend it twice", async () => {
        const { gift_card, code } = await issue(1000)
        const first = await bag([{ variant_id: oak, quantity: 1 }])
        const second = await bag([{ variant_id: walnut, quantity: 1 }])
        for (const c of [first, second]) {
          await ship(c.id, seeded.shippingOptionId)
          // Typed loosely, the way a shopper would.
          await api.post(`/store/carts/${c.id}/store-credit`, { code: code.toLowerCase().replace(/-/g, " ") }, store)
          expect(await cartTotals(c.id)).toMatchObject({ total: 250, credit_line_total: 1000 })
          await pay(c.id)
        }
        const order = (await complete(first.id)).data.order
        expect(order.total).toBe(250)
        const payment = (await api.get(`/admin/orders/${order.id}?fields=*payment_collections`, admin)).data.order.payment_collections[0]
        expect(payment.amount).toBe(250)
        expect(await ledger().balanceOf(gift_card.id)).toBe(0)

        const refusal = await refused(complete(second.id))
        expect(refusal.data.message).toMatch(/no longer covers/)
        expect(await reservations(walnutItem)).toHaveLength(0)
        expect(await ledger().balanceOf(gift_card.id)).toBe(0)
        expect(await ledger().listCreditEntries({ account_id: gift_card.id })).toHaveLength(2)

        // Retrying the first completion returns the same order and debits nothing more.
        const again = (await complete(first.id)).data
        expect(again.order?.id ?? again.id).toBe(order.id)
        expect(await ledger().listCreditEntries({ account_id: gift_card.id, kind: "redeem" })).toHaveLength(1)
      })

      it("places a bag the gift card covers in full without a payment", async () => {
        const { gift_card, code } = await issue(2000)
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.shippingOptionId)
        await api.post(`/store/carts/${cart.id}/store-credit`, { code }, store)
        expect((await cartTotals(cart.id)).total).toBe(0)
        const done = (await complete(cart.id)).data
        expect(done.type).toBe("order")
        expect(done.order.total).toBe(0)
        expect(await ledger().balanceOf(gift_card.id)).toBe(750)
      })

      it("never spends more than the bag costs when the bag shrinks after the card was added", async () => {
        const { gift_card, code } = await issue(2000)
        const cart = await bag([{ variant_id: oak, quantity: 2 }])
        await ship(cart.id, seeded.shippingOptionId)
        await api.post(`/store/carts/${cart.id}/store-credit`, { code }, store)
        expect(await cartTotals(cart.id)).toMatchObject({ total: 500, credit_line_total: 2000 })
        const lineId = (await api.get(`/store/carts/${cart.id}`, store)).data.cart.items[0].id
        await api.post(`/store/carts/${cart.id}/line-items/${lineId}`, { quantity: 1 }, store)
        const refusal = await refused(complete(cart.id))
        expect(refusal.data.message).toMatch(/bag changed/)
        expect(await ledger().balanceOf(gift_card.id)).toBe(2000)
        // Adding it again sizes the credit to the new total.
        await api.post(`/store/carts/${cart.id}/store-credit`, { code }, store)
        expect(await cartTotals(cart.id)).toMatchObject({ total: 0, credit_line_total: 1250 })
        expect((await complete(cart.id)).data.order.total).toBe(0)
        expect(await ledger().balanceOf(gift_card.id)).toBe(750)
      })

      it("gives the balance back when the payment is declined, and when the order is cancelled", async () => {
        await api.post(`/admin/regions/${seeded.regionId}`, { payment_providers: [SYSTEM_PROVIDER_ID, DECLINE_PROVIDER_ID] }, admin)
        const { gift_card, code } = await issue(300)
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        await ship(cart.id, seeded.shippingOptionId)
        await api.post(`/store/carts/${cart.id}/store-credit`, { code }, store)
        await pay(cart.id, DECLINE_PROVIDER_ID)
        const declined = await complete(cart.id).catch((e: { response: { data: unknown } }) => e.response)
        expect(declined.data).not.toHaveProperty("order")
        expect(await ledger().balanceOf(gift_card.id)).toBe(300)

        await pay(cart.id)
        const order = (await complete(cart.id)).data.order
        expect(order.total).toBe(950)
        expect(await ledger().balanceOf(gift_card.id)).toBe(0)
        await api.post(`/admin/orders/${order.id}/cancel`, {}, admin)
        await until(() => ledger().balanceOf(gift_card.id), (b) => b === 300, "released balance")
      })

      it("refuses an unknown code with one message, and takes a gift card off the bag", async () => {
        const cart = await bag([{ variant_id: oak, quantity: 1 }])
        for (const code of ["AAAA-BBBB-CCCC-DDDD", "nope", 42]) {
          const refusal = await refused(api.post(`/store/carts/${cart.id}/store-credit`, { code }, store))
          expect(refusal.status).toBe(404)
          expect(refusal.data.message).toBe("That gift card code is not valid.")
        }
        const { gift_card, code } = await issue(100)
        await api.post(`/store/carts/${cart.id}/store-credit`, { code }, store)
        expect((await cartTotals(cart.id)).total).toBe(1150)
        await api.delete(`/store/carts/${cart.id}/store-credit/${gift_card.id}`, store)
        expect(await cartTotals(cart.id)).toMatchObject({ total: 1250, credit_line_total: 0 })

        await api.post(`/admin/gift-cards/${gift_card.id}`, { disabled: true }, admin)
        expect((await refused(api.post(`/store/carts/${cart.id}/store-credit`, { code }, store))).status).toBe(404)
      })

      it("spends a customer's own store credit only with their sign-in", async () => {
        const shopper = await customer("ada@atelier.test")
        const key = "goodwill-0001-ada"
        for (let i = 0; i < 2; i++) {
          await api.post(`/admin/customers/${shopper.id}/store-credit`, { amount: 200, note: "Late delivery", idempotency_key: key }, admin)
        }
        const mine = (await api.get("/store/identity/store-credit", shopper.headers)).data.accounts
        expect(mine).toHaveLength(1)
        expect(mine[0]).toMatchObject({ balance: 200, kind: "store_credit" })

        const cart = await bag([{ variant_id: oak, quantity: 1 }], shopper.headers)
        expect((await refused(api.post(`/store/carts/${cart.id}/store-credit`, {}, store))).status).toBe(401)
        await api.post(`/store/carts/${cart.id}/store-credit`, {}, shopper.headers)
        await ship(cart.id, seeded.shippingOptionId, undefined, shopper.headers)
        await pay(cart.id, SYSTEM_PROVIDER_ID, shopper.headers)
        expect((await complete(cart.id, shopper.headers)).data.order.total).toBe(1050)
        expect((await api.get("/store/identity/store-credit", shopper.headers)).data.accounts[0].balance).toBe(0)
        const below = await refused(api.post(`/admin/customers/${shopper.id}/store-credit`, { amount: -1 }, admin))
        expect(below.data.message).toMatch(/below zero/)
      })
    })

    describe("returns, refunds and exchanges", () => {
      async function capturedOrder(headers = store, variant = oak) {
        const cart = await bag([{ variant_id: variant, quantity: 1 }], headers)
        await ship(cart.id, seeded.shippingOptionId, undefined, headers)
        await pay(cart.id, SYSTEM_PROVIDER_ID, headers)
        const order = (await complete(cart.id, headers)).data.order
        const detail = (await api.get(`/admin/orders/${order.id}?fields=*items,*payment_collections.payments`, admin)).data.order
        const payment = detail.payment_collections[0].payments[0]
        await api.post(`/admin/payments/${payment.id}/capture`, {}, admin)
        await api.post(`/admin/orders/${order.id}/fulfillments`, { location_id: seeded.stockLocationId, items: [{ id: detail.items[0].id, quantity: 1 }] }, admin)
        return { id: order.id as string, itemId: detail.items[0].id as string, paymentId: payment.id as string }
      }

      async function receiveReturn(orderId: string, itemId: string) {
        const { return: ret } = (await api.post("/admin/returns", { order_id: orderId, location_id: seeded.stockLocationId }, admin)).data
        await api.post(`/admin/returns/${ret.id}/request-items`, { items: [{ id: itemId, quantity: 1 }] }, admin)
        await api.post(`/admin/returns/${ret.id}/shipping-method`, { shipping_option_id: seeded.returnOptionId }, admin)
        await api.post(`/admin/returns/${ret.id}/request`, {}, admin)
        await api.post(`/admin/returns/${ret.id}/receive`, {}, admin)
        await api.post(`/admin/returns/${ret.id}/receive-items`, { items: [{ id: itemId, quantity: 1 }] }, admin)
        await api.post(`/admin/returns/${ret.id}/receive/confirm`, {}, admin)
      }

      const summary = async (orderId: string) => (await api.get(`/admin/orders/${orderId}?fields=summary`, admin)).data.order.summary as { pending_difference: number; refunded_total: number; paid_total: number }

      it("refunds a received return to the card for exactly what is owed", async () => {
        const order = await capturedOrder()
        await receiveReturn(order.id, order.itemId)
        expect((await summary(order.id)).pending_difference).toBe(-1250)
        expect(await level(oakItem, seeded.stockLocationId)).toMatchObject({ stocked_quantity: WAREHOUSE_STOCK })

        const tooMuch = await refused(api.post(`/admin/payments/${order.paymentId}/refund`, { amount: 1251 }, admin))
        expect(tooMuch.status).toBe(400)
        await api.post(`/admin/payments/${order.paymentId}/refund`, { amount: 1250 }, admin)
        expect(await summary(order.id)).toMatchObject({ pending_difference: 0, refunded_total: 1250 })
        // Nothing is left to refund to store credit either.
        expect((await refused(api.post(`/admin/orders/${order.id}/store-credit-refunds`, { amount: 1 }, admin))).status).toBe(400)
      })

      it("refunds a return to the customer's store credit, never more than is owed", async () => {
        const shopper = await customer("ada@atelier.test")
        const order = await capturedOrder(shopper.headers)
        await receiveReturn(order.id, order.itemId)
        const credited = (await api.post(`/admin/orders/${order.id}/store-credit-refunds`, { amount: 1000 }, admin)).data.account
        expect(credited.balance).toBe(1000)
        expect((await summary(order.id)).pending_difference).toBe(-250)
        const over = await refused(api.post(`/admin/orders/${order.id}/store-credit-refunds`, { amount: 251 }, admin))
        expect(over.data.message).toMatch(/more than the pending difference/)
        expect((await api.get("/store/identity/store-credit", shopper.headers)).data.accounts[0].balance).toBe(1000)
        await api.post(`/admin/orders/${order.id}/store-credit-refunds`, { amount: 250 }, admin)
        expect((await summary(order.id)).pending_difference).toBe(0)
        expect((await api.get(`/admin/customers/${shopper.id}/store-credit`, admin)).data.accounts[0].balance).toBe(1250)

        const guest = await capturedOrder(store, walnut)
        await receiveReturn(guest.id, guest.itemId)
        expect((await refused(api.post(`/admin/orders/${guest.id}/store-credit-refunds`, { amount: 10 }, admin))).data.message).toMatch(/guest order/)
      })

      it("exchanges a chair for an ottoman and owes the difference back", async () => {
        const order = await capturedOrder()
        const { exchange } = (await api.post("/admin/exchanges", { order_id: order.id }, admin)).data
        await api.post(`/admin/exchanges/${exchange.id}/inbound/items`, { items: [{ id: order.itemId, quantity: 1 }], location_id: seeded.stockLocationId }, admin)
        await api.post(`/admin/exchanges/${exchange.id}/outbound/items`, { items: [{ variant_id: ottoman, quantity: 1 }] }, admin)
        const requested = (await api.post(`/admin/exchanges/${exchange.id}/request`, {}, admin)).data.exchange
        // Until the chair is back, Medusa counts only the ottoman going out.
        expect((await summary(order.id)).pending_difference).toBe(400)
        const returnId = requested.return_id ?? requested.return?.id
        await api.post(`/admin/returns/${returnId}/receive`, {}, admin)
        await api.post(`/admin/returns/${returnId}/receive-items`, { items: [{ id: order.itemId, quantity: 1 }] }, admin)
        await api.post(`/admin/returns/${returnId}/receive/confirm`, {}, admin)
        expect((await summary(order.id)).pending_difference).toBe(400 - 1250)
        expect(await level(oakItem, seeded.stockLocationId)).toMatchObject({ stocked_quantity: WAREHOUSE_STOCK })
        await api.post(`/admin/payments/${order.paymentId}/refund`, { amount: 850 }, admin)
        expect(await summary(order.id)).toMatchObject({ pending_difference: 0, refunded_total: 850 })
      })
    })

    describe("bundles", () => {
      it("sells a bundle as an inventory kit beside its own component, from one stock ledger", async () => {
        const set = await product("Oslo pair", "oslo-pair", [
          { title: "Oak and walnut", sku: "OSLO-PAIR", amount: 2200, inventory_items: [{ inventory_item_id: oakItem, required_quantity: 1 }, { inventory_item_id: walnutItem, required_quantity: 1 }] },
        ])
        const pair = set["Oak and walnut"]!.variant
        // Only the warehouse holds oak here, so the arithmetic is one ledger.
        await restock(oakItem, seeded.showroomLocationId, 0)
        const cart = await bag([
          { variant_id: pair, quantity: 1 },
          { variant_id: oak, quantity: 1 },
        ])
        await ship(cart.id, seeded.shippingOptionId)
        await pay(cart.id)
        const order = (await complete(cart.id)).data.order
        expect(order.total).toBe(2200 + 1250)
        const sum = (rows: { quantity: number }[]) => rows.reduce((n, r) => n + r.quantity, 0)
        expect(sum(await reservations(oakItem))).toBe(2)
        expect(sum(await reservations(walnutItem))).toBe(1)

        // One oak chair is left: a pair and a chair no longer fit.
        // Each line fits on its own, which is all Medusa checks; together they do not.
        const tooMany = await bag([
          { variant_id: pair, quantity: 1 },
          { variant_id: oak, quantity: 1 },
        ])
        await ship(tooMany.id, seeded.shippingOptionId)
        await pay(tooMany.id)
        const refusal = await refused(complete(tooMany.id))
        expect(refusal.data.message).toMatch(/enough stock to send every piece/)
        expect(sum(await reservations(oakItem))).toBe(2)
        // Either line alone still goes through.
        await api.delete(`/store/carts/${tooMany.id}/line-items/${(await api.get(`/store/carts/${tooMany.id}`, store)).data.cart.items.find((i: { variant_id: string }) => i.variant_id === oak).id}`, store)
        await pay(tooMany.id)
        expect((await complete(tooMany.id)).data.type).toBe("order")
        expect(sum(await reservations(oakItem))).toBe(3)
        expect(sum(await reservations(walnutItem))).toBe(2)
      })
    })

    describe("digital goods", () => {
      let guide: string
      let card: string
      let fileId: string

      beforeEach(async () => {
        // No shipping profile: Medusa ships every line of a product that has one.
        const made = (
          await api.post(
            "/admin/products",
            {
              title: "Care guide and gift card",
              handle: "care-guide",
              status: "published",
              options: [{ title: "Format", values: ["Care guide", "Gift card"] }],
              variants: [
                { title: "Care guide", sku: "CARE-GUIDE", manage_inventory: false, options: { Format: "Care guide" }, prices: [{ currency_code: "usd", amount: 15 }] },
                { title: "Gift card", sku: "GIFT-100", manage_inventory: false, options: { Format: "Gift card" }, prices: [{ currency_code: "usd", amount: 100 }] },
              ],
              sales_channels: [{ id: seeded.salesChannels.web }],
            },
            admin,
          )
        ).data.product as { variants: { id: string; title: string }[] }
        guide = made.variants.find((v) => v.title === "Care guide")!.id
        card = made.variants.find((v) => v.title === "Gift card")!.id
        const [file] = await container.resolve(Modules.FILE).createFiles([
          { filename: "care-guide.pdf", mimeType: "application/pdf", content: Buffer.from("%PDF-1.4 care guide").toString("base64"), access: "private" },
        ])
        fileId = file!.id
        const set = await api.post(`/admin/digital/variants/${guide}`, { kind: "download", file_id: fileId }, admin)
        expect(set.data.digital).toMatchObject({ kind: "download", file_id: fileId, requires_shipping: false })
        expect((await api.post(`/admin/digital/variants/${card}`, { kind: "gift_card" }, admin)).data.digital).toMatchObject({ kind: "gift_card", requires_shipping: false })
      })

      const grantsOf = async (headers: Headers, orderId: string, n: number) =>
        (await until(
          async () => ((await api.get("/store/identity/digital", headers)).data.grants as { id: string; order_id: string; kind: string; code: string | null; balance: number | null; revoked: boolean }[]).filter((g) => g.order_id === orderId),
          (g) => g.length === n,
          `${n} grants for ${orderId}`,
        ))

      it("asks staff for a file, refuses a product Medusa ships, and can turn a variant back", async () => {
        expect((await refused(api.post(`/admin/digital/variants/${guide}`, { kind: "download" }, admin))).data.message).toMatch(/Upload the file/)
        expect((await refused(api.post(`/admin/digital/variants/${guide}`, { kind: "ebook" }, admin))).status).toBe(400)
        // The oak chair's product has a shipping profile.
        expect((await refused(api.post(`/admin/digital/variants/${oak}`, { kind: "gift_card" }, admin))).data.message).toMatch(/has a shipping profile/)
        const back = (await api.post(`/admin/digital/variants/${card}`, { kind: "none" }, admin)).data.digital
        expect(back).toMatchObject({ kind: null })
      })

      it("places a bag of downloads and gift cards with no shipping method and grants each once", async () => {
        const shopper = await customer("cleo@atelier.test")
        const cart = await bag([{ variant_id: guide, quantity: 1 }, { variant_id: card, quantity: 2 }], shopper.headers)
        const lines = (await api.get(`/store/carts/${cart.id}?fields=+items.requires_shipping`, shopper.headers)).data.cart.items as { requires_shipping: boolean }[]
        expect(lines.every((l) => l.requires_shipping === false)).toBe(true)
        await pay(cart.id, SYSTEM_PROVIDER_ID, shopper.headers)
        const order = (await complete(cart.id, shopper.headers)).data.order
        expect(order.total).toBe(215)
        expect(order.shipping_methods ?? []).toHaveLength(0)

        const grants = await grantsOf(shopper.headers, order.id, 3)
        const cards = grants.filter((g) => g.kind === "gift_card")
        expect(cards).toHaveLength(2)
        for (const g of cards) {
          expect(g.code).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/)
          expect(g.balance).toBe(100)
        }
        expect(new Set(cards.map((g) => g.code)).size).toBe(2)

        // A redelivered order.placed grants nothing more.
        expect(await grantOrder(container, order.id)).toHaveLength(0)
        expect(await grantsOf(shopper.headers, order.id, 3)).toHaveLength(3)

        // The download serves the variant's file, to its buyer only.
        const download = grants.find((g) => g.kind === "download")!
        const served = (await api.get(`/store/identity/digital/${download.id}/download`, shopper.headers)).data.download
        expect(served.url).toBe((await container.resolve(Modules.FILE).retrieveFile(fileId)).url)
        const other = await customer("dag@atelier.test")
        expect((await refused(api.get(`/store/identity/digital/${download.id}/download`, other.headers))).status).toBe(404)
        expect((await api.get("/store/identity/digital", other.headers)).data.grants).toHaveLength(0)
        expect((await refused(api.get("/store/identity/digital", store))).status).toBe(401)

        // A bought gift card pays for the next bag like one issued by staff.
        const next = await bag([{ variant_id: ottoman, quantity: 1 }])
        await ship(next.id, seeded.shippingOptionId)
        await api.post(`/store/carts/${next.id}/store-credit`, { code: cards[0]!.code }, store)
        expect(await cartTotals(next.id)).toMatchObject({ total: 300, credit_line_total: 100 })
      })

      it("refuses digital goods to a guest, who would have nowhere to read them", async () => {
        const cart = await bag([{ variant_id: guide, quantity: 1 }])
        await pay(cart.id)
        expect((await refused(complete(cart.id))).data.message).toMatch(/Sign in to buy downloads and gift cards/)
      })

      it("closes the download and stops the gift card when the order is cancelled", async () => {
        const shopper = await customer("eve@atelier.test")
        const cart = await bag([{ variant_id: guide, quantity: 1 }, { variant_id: card, quantity: 1 }], shopper.headers)
        await pay(cart.id, SYSTEM_PROVIDER_ID, shopper.headers)
        const order = (await complete(cart.id, shopper.headers)).data.order
        const code = (await grantsOf(shopper.headers, order.id, 2)).find((g) => g.kind === "gift_card")!.code!

        await api.post(`/admin/orders/${order.id}/cancel`, {}, admin)
        const revoked = await until(
          () => grantsOf(shopper.headers, order.id, 2),
          (g) => g.every((x) => x.revoked),
          "revoked grants",
        )
        expect(revoked.every((g) => g.code === null)).toBe(true)
        const download = revoked.find((g) => g.kind === "download")!
        expect((await refused(api.get(`/store/identity/digital/${download.id}/download`, shopper.headers))).data.message).toMatch(/cancelled/)
        const next = await bag([{ variant_id: ottoman, quantity: 1 }])
        await ship(next.id, seeded.shippingOptionId)
        expect((await refused(api.post(`/store/carts/${next.id}/store-credit`, { code }, store))).status).toBeGreaterThanOrEqual(400)
      })
    })
  },
})
