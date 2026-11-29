import { readMedusaEnv, stripeOptions } from "../env"
import { regionPaymentProviders, STRIPE_PROVIDER_ID, SYSTEM_PROVIDER_ID } from "../payment-providers"

// Shapes only: none of these strings is a real key.
const TEST_KEY = "sk_" + "test_placeholder"
const LIVE_KEY = "sk_" + "live_placeholder"

const PRODUCTION = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://medusa@db/medusa",
  REDIS_URL: "redis://cache:6379",
  JWT_SECRET: "jwt-from-the-secret-store",
  COOKIE_SECRET: "cookie-from-the-secret-store",
  STORE_CORS: "https://atelier.example",
  ADMIN_CORS: "https://commerce.atelier.example",
  AUTH_CORS: "https://atelier.example",
  BETTER_AUTH_JWKS_URL: "https://atelier.example/payload-api/auth/jwks",
  BETTER_AUTH_ISSUER: "https://atelier.example",
}

describe("stripeOptions", () => {
  it("registers nothing without STRIPE_API_KEY", () => {
    expect(stripeOptions({})).toBeUndefined()
  })

  it("accepts a test-mode key and authorises without capturing", () => {
    expect(stripeOptions({ STRIPE_API_KEY: TEST_KEY, STRIPE_WEBHOOK_SECRET: "whsec_x" })).toEqual({
      apiKey: TEST_KEY,
      webhookSecret: "whsec_x",
      capture: false,
    })
  })

  it("refuses a live key unless live mode is switched on, without echoing it", () => {
    expect(() => stripeOptions({ STRIPE_API_KEY: LIVE_KEY })).toThrow(/not a test-mode key/)
    expect(() => stripeOptions({ STRIPE_API_KEY: LIVE_KEY })).not.toThrow(new RegExp(LIVE_KEY))
    expect(stripeOptions({ STRIPE_API_KEY: LIVE_KEY, STRIPE_LIVE_MODE: "true" })?.apiKey).toBe(LIVE_KEY)
  })
})

describe("regionPaymentProviders", () => {
  it("offers only the system provider in development without Stripe", () => {
    expect(regionPaymentProviders({ NODE_ENV: "development" })).toEqual([SYSTEM_PROVIDER_ID])
  })

  it("adds Stripe when a key is set", () => {
    expect(regionPaymentProviders({ NODE_ENV: "development", STRIPE_API_KEY: TEST_KEY })).toEqual([
      STRIPE_PROVIDER_ID,
      SYSTEM_PROVIDER_ID,
    ])
  })

  it("never offers the system provider in production", () => {
    expect(regionPaymentProviders({ ...PRODUCTION, STRIPE_API_KEY: TEST_KEY, STRIPE_WEBHOOK_SECRET: "whsec_x" })).toEqual([STRIPE_PROVIDER_ID])
    expect(() => regionPaymentProviders({ ...PRODUCTION })).toThrow(/Set STRIPE_API_KEY/)
  })

  it("never offers the system provider against a remote database, even without NODE_ENV", () => {
    const remote = { ...PRODUCTION, NODE_ENV: undefined, DATABASE_URL: "postgres://medusa@ep-x.neon.tech/medusa" }
    expect(regionPaymentProviders({ ...remote, STRIPE_API_KEY: TEST_KEY })).toEqual([STRIPE_PROVIDER_ID])
  })
})

describe("readMedusaEnv", () => {
  it("runs development on local defaults", () => {
    const env = readMedusaEnv({ NODE_ENV: "development" })
    expect(env.workerMode).toBe("shared")
    expect(env.redisUrl).toBeUndefined()
    expect(env.storeCors).toContain("http://localhost:3000")
  })

  it("names every missing production setting", () => {
    expect(() => readMedusaEnv({ NODE_ENV: "production" })).toThrow(
      "Medusa production is missing: DATABASE_URL, REDIS_URL, JWT_SECRET, COOKIE_SECRET, STORE_CORS, ADMIN_CORS, AUTH_CORS, BETTER_AUTH_JWKS_URL, BETTER_AUTH_ISSUER.",
    )
  })

  it("refuses development secrets against a remote database when NODE_ENV is missing", () => {
    expect(() => readMedusaEnv({ DATABASE_URL: "postgres://medusa@ep-x.neon.tech/medusa" })).toThrow(
      "Medusa against a remote database is missing: JWT_SECRET, COOKIE_SECRET, STORE_CORS, ADMIN_CORS, AUTH_CORS, BETTER_AUTH_JWKS_URL, BETTER_AUTH_ISSUER.",
    )
    expect(readMedusaEnv({ DATABASE_URL: "postgresql://atelier@localhost:54329/medusa" }).strict).toBe(false)
  })

  it("requires the Stripe webhook secret in production", () => {
    expect(() => stripeOptions({ NODE_ENV: "production", STRIPE_API_KEY: TEST_KEY })).toThrow(/STRIPE_WEBHOOK_SECRET/)
  })

  it("refuses the development secret in production", () => {
    expect(() => readMedusaEnv({ ...PRODUCTION, JWT_SECRET: "supersecret" })).toThrow(/development default/)
  })

  it("accepts a complete production environment", () => {
    expect(readMedusaEnv({ ...PRODUCTION, MEDUSA_WORKER_MODE: "server" }).workerMode).toBe("server")
  })

  it("rejects an unknown worker mode", () => {
    expect(() => readMedusaEnv({ MEDUSA_WORKER_MODE: "both" })).toThrow(/MEDUSA_WORKER_MODE/)
  })
})
