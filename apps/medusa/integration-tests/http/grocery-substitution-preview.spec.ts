import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"

import { restaurant } from "../../src/restaurant"
import { seedStore } from "../../src/scripts/seed"
import { adminSession, refused, type Api } from "../helpers"

jest.setTimeout(240_000)

medusaIntegrationTestRunner({
  env: { BUSINESS_INDUSTRY: "grocery" },
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api

    it("previews and records an eligible grocery preference without charging or editing the cart", async () => {
      const container = getContainer()
      const seeded = await seedStore(container)
      const admin = await adminSession(container)
      const store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
      const foreignChannel = { headers: { "x-publishable-api-key": seeded.publishableKeys.app } }
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = async (handle: string, choices: [string, number][]) =>
        (await api.post("/admin/products", {
          title: handle, handle, status: "published", shipping_profile_id: profile!.id,
          options: [{ title: "Pack", values: choices.map(([name]) => name) }],
          variants: choices.map(([name, amount]) => ({ title: name, sku: `${handle}-${name}`, manage_inventory: true,
            options: { Pack: name }, prices: [{ currency_code: "usd", amount }] })),
          sales_channels: [{ id: seeded.salesChannels.web }],
        }, admin)).data.product
      const fruit = await product("apples", [["original", 5], ["approved", 4.25], ["expensive", 6], ["unavailable", 3]])
      const berries = await product("berries", [["different", 3]])
      const variants = Object.fromEntries(fruit.variants.map((v: { title: string; id: string }) => [v.title, v.id])) as Record<string, string>
      let approvedInventory: string | undefined
      for (const [name, id] of Object.entries(variants)) {
        const variant = (await api.get(`/admin/products/${fruit.id}/variants/${id}?fields=*inventory_items`, admin)).data.variant
        if (name === "approved") approvedInventory = variant.inventory_items[0].inventory_item_id
        await api.post(`/admin/inventory-items/${variant.inventory_items[0].inventory_item_id}/location-levels`, {
          location_id: seeded.stockLocationId, stocked_quantity: name === "unavailable" ? 0 : 8,
        }, admin)
      }
      await api.post("/admin/restaurant/menu-items", { product_id: fruit.id, groups: [] }, admin)
      const location = (await api.post("/admin/restaurant/locations", { stock_location_id: seeded.stockLocationId, name: "Grocery", fulfillment_modes: ["pickup"] }, admin)).data.location
      const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
      const filled = (await api.post(`/store/carts/${cart.id}/menu-items`, { variant_id: variants.original, quantity: 2, modifiers: [] }, store)).data.cart
      const line = filled.items[0]
      const route = `/store/carts/${cart.id}/grocery-substitution-preview`
      const body = { line_id: line.id, substitute_variant_id: variants.approved, allow_substitution: true }
      const select = (overrides: object = {}) => api.post(route, { ...body, ...overrides }, store)
      expect((await refused(select())).data.message).toMatch(/Choose a grocery location/)
      await api.post(`/store/carts/${cart.id}/restaurant`, { location_id: location.id, fulfillment_mode: "pickup" }, store)

      const cartModule = container.resolve(Modules.CART)
      const before = await cartModule.retrieveCart(cart.id, { relations: ["items"] })
      const ok = await select({ max_unit_minor: 99_999 })
      expect(ok.data.preview).toEqual({ line_id: line.id, location_id: location.id,
        original_variant_id: variants.original, substitute_variant_id: variants.approved,
        quantity: 2, currency_code: "usd", max_unit_minor: 500, substitute_unit_minor: 425 })
      expect((await select()).data).toEqual(ok.data)
      const competingCart = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
      const [hold] = await restaurant(container).createKitchenStockHolds([{
        cart_id: competingCart.id, stock_location_id: seeded.stockLocationId,
        inventory_item_id: approvedInventory!, quantity: 7, expires_at: new Date(Date.now() + 60_000),
      }])
      expect((await refused(select())).data.message).toMatch(/unavailable at this location/)
      await restaurant(container).deleteKitchenStockHolds(hold!.id)
      expect((await select()).data).toEqual(ok.data)

      expect((await refused(select({ allow_substitution: false }))).status).toBe(400)
      expect((await refused(select({ line_id: "cali_UNKNOWNLINE1234" }))).status).toBe(404)
      expect((await refused(select({ substitute_variant_id: variants.expensive, max_unit_minor: 99_999 }))).data.message).toMatch(/costs more/)
      expect((await refused(select({ substitute_variant_id: variants.unavailable }))).data.message).toMatch(/unavailable at this location/)
      expect((await refused(select({ substitute_variant_id: berries.variants[0].id }))).data.message).toMatch(/variant of this product/)
      expect((await refused(api.post(route, body, foreignChannel))).status).toBe(404)

      const preference = `/store/carts/${cart.id}/grocery-substitution-consent`
      const readConsent = () => api.get(`${preference}?line_id=${line.id}`, store)
      const saveConsent = (input: object) => api.post(preference, { ...body, ...input }, store)
      expect((await readConsent()).data.consent).toBeNull()
      expect((await refused(saveConsent({ expected_version: 0, request_id: "consent-no-stock-001", substitute_variant_id: variants.unavailable }))).data.message).toMatch(/unavailable/)
      const changes = [
        { expected_version: 0, request_id: "consent-approve-001", max_unit_minor: 99_999 },
        { expected_version: 0, request_id: "consent-approve-002" },
      ]
      const results = await Promise.allSettled(changes.map(saveConsent))
      const winningIndex = results.findIndex((result) => result.status === "fulfilled")
      const winner = results[winningIndex]
      const loser = results[1 - winningIndex]
      expect(winner?.status).toBe("fulfilled")
      expect(loser?.status).toBe("rejected")
      if (winner?.status !== "fulfilled" || loser?.status !== "rejected") throw new Error("Expected exactly one preference revision to be written")
      expect(loser.reason.response.status).toBe(409)
      const accepted = winner.value.data.consent
      const { substitute_unit_minor, ...frozenLine } = ok.data.preview
      expect(substitute_unit_minor).toBe(425)
      expect(accepted).toEqual({ ...frozenLine, version: 1 })
      expect((await saveConsent(changes[winningIndex]!)).data.consent).toEqual(accepted)
      expect((await readConsent()).data.consent).toEqual(accepted)
      expect((await refused(saveConsent({ ...changes[winningIndex], substitute_variant_id: variants.expensive }))).status).toBe(409)
      expect((await refused(api.get(`${preference}?line_id=${line.id}`, foreignChannel))).status).toBe(404)

      const revoke = { line_id: line.id, allow_substitution: false, expected_version: 1, request_id: "consent-revoke-001" }
      const revoked = (await api.post(preference, revoke, store)).data.consent
      expect(revoked).toEqual({ ...accepted, substitute_variant_id: null, version: 2 })
      expect((await api.post(preference, revoke, store)).data.consent).toEqual(revoked)
      expect((await refused(saveConsent(changes[winningIndex]!))).status).toBe(409)
      expect((await readConsent()).data.consent).toEqual(revoked)

      const customer = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "private@grocery.test", has_account: true })
      await cartModule.updateCarts(cart.id, { customer_id: customer.id })
      expect((await refused(select())).status).toBe(404)
      expect((await refused(readConsent())).status).toBe(404)
      expect((await refused(saveConsent({ expected_version: 2, request_id: "consent-unauthorized" }))).status).toBe(404)
      await cartModule.updateCarts(cart.id, { customer_id: null })
      const after = await cartModule.retrieveCart(cart.id, { relations: ["items"] })
      expect(after.metadata).toEqual(before.metadata)
      expect(after.items).toEqual(before.items)
      const { count } = await container.resolve(Modules.PAYMENT).listAndCountPaymentCollections({}).then(([, count]) => ({ count }))
      expect(count).toBe(0)

      // A later cart edit cannot change the saved price/location/quantity fence.
      await api.post(`/store/carts/${cart.id}/line-items/${line.id}`, { quantity: 3 }, store)
      expect((await refused(saveConsent({ expected_version: 2, request_id: "consent-after-cart-edit" }))).status).toBe(409)
      expect((await readConsent()).data.consent).toEqual(revoked)

      process.env.BUSINESS_DISABLE = "kitchen"
      try {
        expect((await refused(select())).status).toBe(404)
        expect((await refused(readConsent())).status).toBe(404)
      }
      finally { delete process.env.BUSINESS_DISABLE }
    })
  },
})
