// M0 done-when: a product created by hand in the admin can be bought through
// the Store API. Runs against a real Medusa on a throwaway Postgres database
// that medusaIntegrationTestRunner creates and drops.
//
// Payment uses Medusa's system provider (pp_system_default). The Stripe leg is
// NOT VERIFIED here: it needs a Stripe test key (STRIPE_API_KEY), which is an
// owner action (docs/evidence/P3-0/AUDIT.md).
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules, generateJwtToken } from "@medusajs/framework/utils"

import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, STORE, type SeedResult } from "../../src/scripts/seed"

jest.setTimeout(120 * 1000)

const ADMIN_EMAIL = "staff@atelier.test"

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    let seeded: SeedResult
    let adminHeaders: { headers: Record<string, string> }

    beforeEach(async () => {
      const container = getContainer()
      seeded = await seedStore(container)

      // An admin session the way Medusa's own route tests build one: a user,
      // an auth identity whose app_metadata names it, and a JWT signed with
      // the project's jwtSecret.
      const userService = container.resolve(Modules.USER)
      const authService = container.resolve(Modules.AUTH)
      const user = await userService.createUsers({ email: ADMIN_EMAIL })
      const identity = await authService.createAuthIdentities({
        provider_identities: [{ provider: "emailpass", entity_id: ADMIN_EMAIL }],
        app_metadata: { user_id: user.id },
      })
      const { jwtSecret } = container.resolve("configModule").projectConfig.http
      const token = generateJwtToken(
        { actor_id: user.id, actor_type: "user", auth_identity_id: identity.id, app_metadata: { user_id: user.id } },
        { secret: jwtSecret, expiresIn: "1h" },
      )
      adminHeaders = { headers: { authorization: `Bearer ${token}` } }
    })

    describe("seed", () => {
      it("creates the US region, two scoped channels and a key for each", async () => {
        const region = (await api.get(`/admin/regions/${seeded.regionId}?fields=*countries,*payment_providers`, adminHeaders)).data.region
        expect(region.currency_code).toBe("usd")
        expect(region.countries.map((c: { iso_2: string }) => c.iso_2)).toEqual(["us"])
        expect(region.payment_providers.map((p: { id: string }) => p.id)).toEqual([SYSTEM_PROVIDER_ID])

        const keys = (await api.get(`/admin/api-keys?type=publishable&fields=title,token,*sales_channels`, adminHeaders)).data.api_keys
        const byTitle = Object.fromEntries(keys.map((k: { title: string }) => [k.title, k]))
        expect(byTitle[STORE.channels.web.key].sales_channels.map((c: { id: string }) => c.id)).toEqual([seeded.salesChannels.web])
        expect(byTitle[STORE.channels.app.key].sales_channels.map((c: { id: string }) => c.id)).toEqual([seeded.salesChannels.app])
      })

      it("changes nothing when it runs again", async () => {
        const container = getContainer()
        const count = async () => ({
          regions: (await container.resolve(Modules.REGION).listRegions({})).length,
          channels: (await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({})).length,
          keys: (await container.resolve(Modules.API_KEY).listApiKeys({ type: "publishable" })).length,
          locations: (await container.resolve(Modules.STOCK_LOCATION).listStockLocations({})).length,
          shippingOptions: (await container.resolve(Modules.FULFILLMENT).listShippingOptions({})).length,
          taxRegions: (await container.resolve(Modules.TAX).listTaxRegions({})).length,
        })
        const before = await count()
        const again = await seedStore(container)
        expect(again).toEqual(seeded)
        expect(await count()).toEqual(before)
      })
    })

    describe("checkout", () => {
      let variantId: string
      let inventoryItemId: string

      beforeEach(async () => {
        // The product a merchant would create in Medusa Admin: one Material
        // option, one variant, a USD price, sold on the web channel only.
        const [profile] = await getContainer().resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
        const product = (
          await api.post(
            "/admin/products",
            {
              title: "Oslo lounge chair",
              handle: "oslo-lounge-chair",
              status: "published",
              shipping_profile_id: profile!.id,
              options: [{ title: "Material", values: ["Oiled oak"] }],
              variants: [
                {
                  title: "Oiled oak",
                  sku: "OSLO-OAK",
                  manage_inventory: true,
                  options: { Material: "Oiled oak" },
                  // Medusa v2 amounts are in the currency's main unit: $1,250.00.
                  prices: [{ currency_code: "usd", amount: 1250 }],
                },
              ],
              sales_channels: [{ id: seeded.salesChannels.web }],
            },
            adminHeaders,
          )
        ).data.product
        variantId = product.variants[0].id

        const variant = (
          await api.get(`/admin/products/${product.id}/variants/${variantId}?fields=*inventory_items`, adminHeaders)
        ).data.variant
        inventoryItemId = variant.inventory_items[0].inventory_item_id
        await api.post(
          `/admin/inventory-items/${inventoryItemId}/location-levels`,
          { location_id: seeded.stockLocationId, stocked_quantity: 3 },
          adminHeaders,
        )
      })

      it("buys the product through the Store API and reserves its stock", async () => {
        const store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }

        let cart = (await api.post("/store/carts", { region_id: seeded.regionId, email: "guest@atelier.test" }, store)).data.cart
        expect(cart.sales_channel_id).toBe(seeded.salesChannels.web)

        cart = (await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, store)).data.cart
        cart = (
          await api.post(
            `/store/carts/${cart.id}`,
            {
              shipping_address: {
                first_name: "Ada",
                last_name: "Guest",
                address_1: "1 Main Street",
                city: "New York",
                province: "NY",
                postal_code: "10001",
                country_code: "us",
              },
            },
            store,
          )
        ).data.cart

        const options = (await api.get(`/store/shipping-options?cart_id=${cart.id}`, store)).data.shipping_options
        expect(options.map((o: { id: string }) => o.id)).toContain(seeded.shippingOptionId)
        await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: seeded.shippingOptionId }, store)

        const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
        await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)

        const completed = (await api.post(`/store/carts/${cart.id}/complete`, {}, store)).data
        expect(completed.type).toBe("order")
        expect(completed.order.currency_code).toBe("usd")
        expect(completed.order.items).toHaveLength(1)
        expect(completed.order.items[0].variant_id).toBe(variantId)
        // The client sent no price: the total is Medusa's.
        expect(completed.order.total).toBe(1250)

        const reservations = (await api.get(`/admin/reservations?inventory_item_id[]=${inventoryItemId}`, adminHeaders)).data.reservations
        expect(reservations).toHaveLength(1)
        expect(reservations[0].quantity).toBe(1)
      })

      it("refuses a system-provider payment session outside local development", async () => {
        const store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
        const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, store)).data.cart
        await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, store)
        const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection

        // The guard reads the environment per request (src/api/system-payment-guard.ts):
        // point this process at a remote database, with the secrets that then become required.
        const saved = { ...process.env }
        Object.assign(process.env, {
          DATABASE_URL: "postgres://medusa@ep-guard.neon.tech/medusa",
          JWT_SECRET: "guard-jwt",
          COOKIE_SECRET: "guard-cookie",
          STORE_CORS: "https://atelier.example",
          ADMIN_CORS: "https://commerce.atelier.example",
          AUTH_CORS: "https://atelier.example",
          BETTER_AUTH_JWKS_URL: "https://atelier.example/payload-api/auth/jwks",
          BETTER_AUTH_ISSUER: "https://atelier.example",
        })
        try {
          const refused = await api
            .post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
            .catch((error: { response: { status: number } }) => error.response)
          expect(refused.status).toBe(400)
        } finally {
          process.env = saved
        }
      })

      it("lists a web-only product to the web key and not to the app key", async () => {
        const handles = async (key: string) =>
          (await api.get("/store/products?fields=handle", { headers: { "x-publishable-api-key": key } })).data.products.map(
            (p: { handle: string }) => p.handle,
          )
        expect(await handles(seeded.publishableKeys.web)).toContain("oslo-lounge-chair")
        expect(await handles(seeded.publishableKeys.app)).not.toContain("oslo-lounge-chair")
        // Medusa 2.23.1 does not stop that variant from being added to an
        // app-channel cart: add-to-cart checks stock locations, not product
        // channel membership (core-flows dist/cart/utils/prepare-confirm-inventory-input.js).
        // Follow-up in docs/evidence/P3-0/AUDIT.md.
      })
    })
  },
})
