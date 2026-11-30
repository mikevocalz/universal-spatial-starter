import { isLocalDatabase, readMedusaEnv, stripeOptions } from "../env"
import { regionPaymentProviders, STRIPE_PROVIDER_ID, SYSTEM_PROVIDER_ID } from "../payment-providers"

// Shapes only: none of these strings is a real key.
const TEST_KEY = "sk_" + "test_placeholder"
const LIVE_KEY = "sk_" + "live_placeholder"

const PRODUCTION = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://medusa@db/medusa",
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
    expect(env.directDatabaseUrl).toBeUndefined()
    expect(env.dbPoolMax).toBe(10)
    expect(env.infraPoolMax).toBe(8)
    expect(env.storeCors).toContain("http://localhost:3000")
  })

  it("names every missing production setting", () => {
    expect(() => readMedusaEnv({ NODE_ENV: "production" })).toThrow(
      "Medusa production is missing: DATABASE_URL, JWT_SECRET, COOKIE_SECRET, STORE_CORS, ADMIN_CORS, AUTH_CORS, BETTER_AUTH_JWKS_URL, BETTER_AUTH_ISSUER.",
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

  it("needs no Redis setting in production", () => {
    const env = readMedusaEnv({ ...PRODUCTION })
    expect(env).not.toHaveProperty("redisUrl")
    expect(Object.keys(PRODUCTION).some((name) => /REDIS/i.test(name))).toBe(false)
  })

  it("requires the unpooled URL when DATABASE_URL is a Neon pooler host", () => {
    const pooled = "postgresql://medusa@ep-x-pooler.us-east-2.aws.neon.tech/medusa?sslmode=require"
    expect(() => readMedusaEnv({ ...PRODUCTION, DATABASE_URL: pooled })).toThrow(/DATABASE_URL_UNPOOLED/)
    const direct = "postgresql://medusa@ep-x.us-east-2.aws.neon.tech/medusa?sslmode=require"
    expect(readMedusaEnv({ ...PRODUCTION, DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: direct }).directDatabaseUrl).toBe(direct)
  })

  it("reads the pool sizes and rejects nonsense", () => {
    expect(readMedusaEnv({ MEDUSA_DB_POOL_MAX: "4", MEDUSA_INFRA_POOL_MAX: "2" })).toMatchObject({ dbPoolMax: 4, infraPoolMax: 2 })
    expect(() => readMedusaEnv({ MEDUSA_INFRA_POOL_MAX: "0" })).toThrow(/MEDUSA_INFRA_POOL_MAX/)
  })

  it("refuses the infrastructure probe in production", () => {
    expect(() => readMedusaEnv({ ...PRODUCTION, MEDUSA_INFRA_PROBE: "true" })).toThrow(/MEDUSA_INFRA_PROBE/)
  })

  it("expires staff tokens after 8 hours unless told otherwise", () => {
    expect(readMedusaEnv({}).jwtExpiresIn).toBe("8h")
    expect(readMedusaEnv({ MEDUSA_JWT_EXPIRES_IN: "1h" }).jwtExpiresIn).toBe("1h")
  })

  it("does not take a URL whose ?host= points elsewhere as local", () => {
    expect(isLocalDatabase("postgresql://u@localhost/db?host=db.example.com")).toBe(false)
    expect(isLocalDatabase("postgresql://u@localhost:5432/db")).toBe(true)
  })

  it("rejects an unknown worker mode", () => {
    expect(() => readMedusaEnv({ MEDUSA_WORKER_MODE: "both" })).toThrow(/MEDUSA_WORKER_MODE/)
  })
})
