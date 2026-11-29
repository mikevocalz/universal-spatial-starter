// M2 done-when (prompt 3): one identity. A Better Auth token signs a customer
// in to Medusa; forged, expired and wrong-audience tokens are refused; web
// and native clients that sign in once see the same bag and orders; and the
// access matrix holds for anonymous, customer and staff.
//
// Better Auth is stood in for by a JWKS served from this process with an
// Ed25519 key, signing tokens of the shape Better Auth's jwt plugin issues
// (packages/payload/src/auth/options.ts; checked against the real plugin in
// packages/payload/src/__tests__/integration.test.ts, "publishes a JWKS whose
// key verifies the session JWT").
import { createHmac, generateKeyPairSync, sign, type KeyObject } from "node:crypto"
import { createServer, type Server } from "node:http"

import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules, generateJwtToken } from "@medusajs/framework/utils"

import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"

jest.setTimeout(180 * 1000)

const JWKS_PORT = Number(process.env.M2_JWKS_PORT ?? 39482)
const ISSUER = "http://localhost:3999"
const KID = "better-auth-test-key"

const { publicKey, privateKey } = generateKeyPairSync("ed25519")
const intruder = generateKeyPairSync("ed25519")

function b64(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url")
}

type Claims = Record<string, unknown>

/** A token shaped like Better Auth's: EdDSA, kid, iss and aud the API origin, 15 minutes. */
function betterAuthToken(claims: Claims = {}, options: { key?: KeyObject; header?: Record<string, unknown> } = {}): string {
  const now = Math.floor(Date.now() / 1000)
  const body = { iat: now, exp: now + 15 * 60, iss: ISSUER, aud: ISSUER, sub: "101", email: "ada@atelier.test", email_verified: true, name: "Ada Lovelace", role: "customer", ...claims }
  const head = b64({ alg: "EdDSA", kid: KID, typ: "JWT", ...options.header })
  const input = `${head}.${b64(body)}`
  return `${input}.${sign(null, Buffer.from(input), options.key ?? privateKey).toString("base64url")}`
}

let jwks: Server

// Set before the runner loads medusa-config.ts, which reads them once
// (src/env.ts); the runner's own `env` option is applied too late for that.
process.env.BETTER_AUTH_JWKS_URL = `http://127.0.0.1:${JWKS_PORT}/payload-api/auth/jwks`
process.env.BETTER_AUTH_ISSUER = ISSUER
// Production's rule (src/env.ts strict mode), switched on for this suite.
process.env.BETTER_AUTH_REQUIRE_VERIFIED_EMAIL = "true"

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    let seeded: SeedResult
    let staff: { headers: Record<string, string> }
    let variantId: string

    const store = () => ({ headers: { "x-publishable-api-key": seeded.publishableKeys.web } })
    const as = (token: string) => ({ headers: { ...store().headers, authorization: `Bearer ${token}` } })
    const status = (promise: Promise<{ status: number }>) =>
      promise.then((r) => r.status, (error: { response?: { status: number } }) => error.response?.status ?? 0)
    const signIn = async (claims: Claims = {}) => (await api.post("/store/identity/session", { token: betterAuthToken(claims) }, store())).data

    beforeAll(async () => {
      jwks = createServer((req, res) => {
        if (req.url !== "/payload-api/auth/jwks") return void res.writeHead(404).end()
        res.writeHead(200, { "content-type": "application/json" })
        res.end(JSON.stringify({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: KID, alg: "EdDSA" }] }))
      })
      await new Promise<void>((resolve) => jwks.listen(JWKS_PORT, "127.0.0.1", resolve))
    })

    afterAll(async () => {
      await new Promise((resolve) => jwks.close(resolve))
    })

    beforeEach(async () => {
      const container = getContainer()
      seeded = await seedStore(container)
      // Staff: a Medusa admin user with an emailpass identity (P3-0
      // DECISIONS.md 4), signed the way checkout.spec.ts signs one.
      const user = await container.resolve(Modules.USER).createUsers({ email: "staff@atelier.test" })
      const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
        provider_identities: [{ provider: "emailpass", entity_id: "staff@atelier.test" }],
        app_metadata: { user_id: user.id },
      })
      const { jwtSecret } = container.resolve("configModule").projectConfig.http
      const token = generateJwtToken(
        { actor_id: user.id, actor_type: "user", auth_identity_id: identity.id, app_metadata: { user_id: user.id } },
        { secret: jwtSecret as string, expiresIn: "1h" },
      )
      staff = { headers: { authorization: `Bearer ${token}` } }

      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Oslo lounge chair",
            handle: "oslo-lounge-chair",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Material", values: ["Oiled oak"] }],
            variants: [{ title: "Oiled oak", sku: "OSLO-OAK", manage_inventory: false, options: { Material: "Oiled oak" }, prices: [{ currency_code: "usd", amount: 1250 }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          staff,
        )
      ).data.product
      variantId = product.variants[0].id
    })

    describe("sign-in", () => {
      it("turns a Better Auth token into a Medusa customer session, creating the customer once", async () => {
        const first = await signIn()
        expect(first.customer_id).toMatch(/^cus_/)
        const me = (await api.get("/store/customers/me", as(first.token))).data.customer
        expect(me).toMatchObject({ email: "ada@atelier.test", first_name: "Ada", last_name: "Lovelace", has_account: true })
        expect(me.metadata.better_auth_user_id).toBe("101")

        const again = await signIn()
        expect(again.customer_id).toBe(first.customer_id)
        const customers = await getContainer().resolve(Modules.CUSTOMER).listCustomers({ email: "ada@atelier.test" })
        expect(customers).toHaveLength(1)
        expect((await api.get("/store/identity/me", as(again.token))).data).toEqual({ customer_id: first.customer_id, better_auth_user_id: "101" })
      })

      it("creates one customer when web and native sign in for the first time at once", async () => {
        const [a, b] = await Promise.all([signIn({ sub: "202", email: "both@atelier.test" }), signIn({ sub: "202", email: "both@atelier.test" })])
        expect(a.customer_id).toBe(b.customer_id)
        expect(await getContainer().resolve(Modules.CUSTOMER).listCustomers({ email: "both@atelier.test" })).toHaveLength(1)
      })

      it("carries email and name changes from Better Auth to Medusa", async () => {
        const { customer_id } = await signIn()
        const changed = await signIn({ email: "ada.king@atelier.test", name: "Ada King" })
        expect(changed.customer_id).toBe(customer_id)
        expect((await api.get("/store/customers/me", as(changed.token))).data.customer).toMatchObject({
          email: "ada.king@atelier.test",
          first_name: "Ada",
          last_name: "King",
        })
      })

      it("issues a Medusa token that ends when the Better Auth token does", async () => {
        const now = Math.floor(Date.now() / 1000)
        const session = await signIn({ iat: now, exp: now + 3 })
        expect(new Date(session.expires_at).getTime()).toBe((now + 3) * 1000)
        expect(await status(api.get("/store/customers/me", as(session.token)))).toBe(200)
        // Neither renewal path stretches it: no refresh, no cookie session.
        expect(await status(api.post("/auth/token/refresh", {}, as(session.token)))).toBe(401)
        expect(await status(api.post("/auth/session", {}, as(session.token)))).toBe(401)
        await new Promise((resolve) => setTimeout(resolve, 4500))
        expect(await status(api.get("/store/customers/me", as(session.token)))).toBe(401)
      })
    })

    describe("refused tokens", () => {
      const now = () => Math.floor(Date.now() / 1000)
      const hs256 = () => {
        // Algorithm confusion: an HMAC token keyed with the public key's bytes.
        const head = b64({ alg: "HS256", kid: KID, typ: "JWT" })
        const body = b64({ iat: now(), exp: now() + 600, iss: ISSUER, aud: ISSUER, sub: "101", email: "ada@atelier.test" })
        const mac = createHmac("sha256", publicKey.export({ format: "der", type: "spki" })).update(`${head}.${body}`).digest("base64url")
        return `${head}.${body}.${mac}`
      }
      const cases: [string, () => unknown][] = [
        ["forged (another key)", () => betterAuthToken({}, { key: intruder.privateKey })],
        ["expired", () => betterAuthToken({ iat: now() - 1200, exp: now() - 300 })],
        ["for another audience", () => betterAuthToken({ aud: "https://elsewhere.example" })],
        ["from another issuer", () => betterAuthToken({ iss: "https://elsewhere.example" })],
        ["unsigned (alg none)", () => `${b64({ alg: "none", typ: "JWT" })}.${b64({ iat: now(), exp: now() + 600, iss: ISSUER, aud: ISSUER, sub: "101", email: "a@b.c" })}.`],
        ["HS256 keyed with the public key", hs256],
        ["longer-lived than Better Auth issues", () => betterAuthToken({ iat: now() - 3600, exp: now() + 3600 })],
        ["without a subject", () => betterAuthToken({ sub: undefined })],
        ["for an email Better Auth has not verified", () => betterAuthToken({ email_verified: false })],
        ["tampered after signing", () => betterAuthToken().replace(/\.([^.]+)\./, (_m, body: string) => `.${b64({ ...JSON.parse(Buffer.from(body, "base64url").toString()), sub: "999" })}.`)],
        ["missing", () => undefined],
        ["not a string", () => ({ token: "x" })],
      ]
      for (const [name, make] of cases) {
        it(`refuses a token ${name}`, async () => {
          expect(await status(api.post("/store/identity/session", { token: make() }, store()))).toBe(401)
        })
      }
      it("creates no customer for any refused token", async () => {
        expect(await getContainer().resolve(Modules.CUSTOMER).listCustomers({})).toHaveLength(0)
      })
    })

    describe("one identity", () => {
      it("has no second sign-up or password anywhere", async () => {
        // authMethodsPerActor limits customers to better-auth (medusa-config.ts);
        // Medusa answers 400 for a provider the actor may not use.
        expect(await status(api.post("/auth/customer/emailpass/register", { email: "eve@atelier.test", password: "a long password" }))).toBe(400)
        expect(await status(api.post("/auth/customer/emailpass", { email: "eve@atelier.test", password: "a long password" }))).toBe(400)
        expect(await getContainer().resolve(Modules.AUTH).listAuthIdentities({})).toHaveLength(1) // the staff identity only
        // Medusa wants a registration token here first (401); refuseCustomerSignUp
        // is the second wall, covered in src/__tests__/identity-guards.unit.spec.ts.
        expect(await status(api.post("/store/customers", { email: "eve@atelier.test" }, store()))).toBe(401)
        // The provider's generic routes are closed: only the exchange signs in.
        expect(await status(api.post("/auth/customer/better-auth", { token: betterAuthToken() }))).toBe(401)
        expect(await status(api.post("/auth/customer/better-auth/register", { token: betterAuthToken() }))).toBe(401)
        // However the provider is spelled: Express decodes params after matching the raw path.
        expect(await status(api.post("/auth/customer/%62etter-auth", { token: betterAuthToken() }))).toBe(401)
        expect(await status(api.post("/auth/customer/Better-Auth", { token: betterAuthToken() }))).toBe(401)
        expect(await status(api.post("/auth/customer/better-auth/", { token: betterAuthToken() }))).toBe(401)
      })

      it("never makes a Better Auth admin a Medusa admin", async () => {
        const token = betterAuthToken({ role: "admin", sub: "1" })
        expect(await status(api.post("/auth/user/better-auth", { token }))).toBe(401)
        expect(await status(api.post("/auth/user/%62etter-auth", { token }))).toBe(401)
        const session = await signIn({ role: "admin", sub: "1", email: "owner@atelier.test" })
        expect(await status(api.get("/admin/products", as(session.token)))).toBe(401)
      })

      it("keeps the Better Auth id out of the customer's own edits", async () => {
        const { token } = await signIn()
        expect(await status(api.post("/store/customers/me", { metadata: { better_auth_user_id: "1" } }, as(token)))).toBe(400)
        expect(await status(api.post("/store/customers/me", { first_name: "Ada" }, as(token)))).toBe(200)
      })
    })

    describe("access matrix", () => {
      type Who = "anonymous" | "customer" | "staff"
      const routes: [string, string, Record<Who, number>][] = [
        ["GET", "/store/products", { anonymous: 200, customer: 200, staff: 200 }],
        ["GET", "/store/customers/me", { anonymous: 401, customer: 200, staff: 401 }],
        ["GET", "/store/identity/me", { anonymous: 401, customer: 200, staff: 401 }],
        ["GET", "/store/identity/cart", { anonymous: 401, customer: 200, staff: 401 }],
        ["GET", "/store/orders", { anonymous: 401, customer: 200, staff: 401 }],
        ["GET", "/admin/products", { anonymous: 401, customer: 401, staff: 200 }],
        ["GET", "/admin/customers", { anonymous: 401, customer: 401, staff: 200 }],
        ["GET", "/admin/orders", { anonymous: 401, customer: 401, staff: 200 }],
      ]
      it("answers each caller as the table says", async () => {
        const { token } = await signIn()
        const headers: Record<Who, Record<string, string>> = {
          anonymous: store().headers,
          customer: as(token).headers,
          staff: { ...store().headers, ...staff.headers },
        }
        const got: string[] = []
        const want: string[] = []
        for (const [method, path, expected] of routes) {
          for (const who of Object.keys(expected) as Who[]) {
            const code = await status(method === "GET" ? api.get(path, { headers: headers[who] }) : api.post(path, {}, { headers: headers[who] }))
            got.push(`${who} ${method} ${path} ${code}`)
            want.push(`${who} ${method} ${path} ${expected[who]}`)
          }
        }
        expect(got).toEqual(want)
      })
    })

    describe("bag and orders across web and native", () => {
      const address = { first_name: "Ada", last_name: "Lovelace", address_1: "1 Main Street", city: "New York", province: "NY", postal_code: "10001", country_code: "us" }

      async function guestCart(quantity: number) {
        const cart = (await api.post("/store/carts", { region_id: seeded.regionId }, store())).data.cart
        await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity }, store())
        return cart.id as string
      }
      const quantityOf = (cart: { items: { variant_id: string; quantity: number }[] }) => cart.items.find((i) => i.variant_id === variantId)?.quantity

      it("moves the guest bag to the customer on sign-in, and both clients see one bag and one order history", async () => {
        // Web: a guest bag, then sign-in. No customer cart yet, so the guest cart becomes it.
        const webGuest = await guestCart(1)
        const web = await signIn()
        const afterWeb = (await api.post("/store/identity/cart", { cart_id: webGuest }, as(web.token))).data.cart
        expect(afterWeb.id).toBe(webGuest)
        expect(afterWeb.customer_id).toBe(web.customer_id)

        // Native: its own guest bag, then the same person signs in there.
        const nativeGuest = await guestCart(2)
        const native = await signIn()
        expect(native.customer_id).toBe(web.customer_id)
        const merged = (await api.post("/store/identity/cart", { cart_id: nativeGuest }, as(native.token))).data.cart
        expect(merged.id).toBe(webGuest)
        expect(quantityOf(merged)).toBe(3)
        // A retried merge adds nothing twice.
        expect(quantityOf((await api.post("/store/identity/cart", { cart_id: nativeGuest }, as(native.token))).data.cart)).toBe(3)

        // Both clients now read the same bag.
        const webView = (await api.get("/store/identity/cart", as(web.token))).data.cart
        const nativeView = (await api.get("/store/identity/cart", as(native.token))).data.cart
        expect(webView.id).toBe(nativeView.id)
        expect(quantityOf(webView)).toBe(3)

        // Native checks out; the order shows on web too.
        const cartId = nativeView.id
        await api.post(`/store/carts/${cartId}`, { shipping_address: address }, as(native.token))
        await api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: seeded.shippingOptionId }, as(native.token))
        const collection = (await api.post("/store/payment-collections", { cart_id: cartId }, as(native.token))).data.payment_collection
        await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, as(native.token))
        const completed = (await api.post(`/store/carts/${cartId}/complete`, {}, as(native.token))).data
        expect(completed.type).toBe("order")
        expect(completed.order.total).toBe(3750)

        const webOrders = (await api.get("/store/orders", as(web.token))).data.orders.map((o: { id: string }) => o.id)
        const nativeOrders = (await api.get("/store/orders", as(native.token))).data.orders.map((o: { id: string }) => o.id)
        expect(webOrders).toEqual([completed.order.id])
        expect(nativeOrders).toEqual(webOrders)
        // The bag is empty again on both once the order is placed.
        expect((await api.get("/store/identity/cart", as(web.token))).data.cart).toBeNull()
      })

      it("never hands one customer another customer's cart", async () => {
        const ada = await signIn()
        const adaCart = await guestCart(1)
        await api.post("/store/identity/cart", { cart_id: adaCart }, as(ada.token))
        const eve = await signIn({ sub: "303", email: "eve@atelier.test", name: "Eve" })
        expect(await status(api.post("/store/identity/cart", { cart_id: adaCart }, as(eve.token)))).toBe(404)
        expect(await status(api.post("/store/identity/cart", { cart_id: "not-a-cart" }, as(eve.token)))).toBe(400)
      })
    })
  },
})
