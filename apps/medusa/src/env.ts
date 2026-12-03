// Server-only settings for the Medusa process. Nothing here is ever exposed
// under a NEXT_PUBLIC_ or EXPO_PUBLIC_ name; the storefronts only ever get a
// publishable key (pk_...), which Medusa designs to be public.

import { isPoolerUrl } from "./infra/postgres/config"

const DEV_SECRET = "supersecret"

export type MedusaEnv = {
  production: boolean
  /** Production, or any process pointed at a database that is not on this machine. */
  strict: boolean
  databaseUrl: string | undefined
  /** Neon's unpooled host, for the one LISTEN connection per process (ADR 0013). */
  directDatabaseUrl: string | undefined
  /** Medusa's own knex pool, per process. */
  dbPoolMax: number
  /** The infrastructure modules' shared pool (events, workflows, jobs, caches), per process. */
  infraPoolMax: number
  /** Lifetime of the JWTs Medusa signs at sign-in (staff; customers' follow Better Auth's). */
  jwtExpiresIn: string
  /** How long a worker may go silent before pg-boss hands its job to another (minimum 10). */
  jobHeartbeatSeconds: number
  jwtSecret: string
  cookieSecret: string
  storeCors: string
  adminCors: string
  authCors: string
  backendUrl: string | undefined
  workerMode: "shared" | "worker" | "server"
  disableAdmin: boolean
  /** Where customer sign-in tokens come from (M2): Better Auth on Payload. */
  betterAuth: { jwksUrl: string; issuer: string; audience: string; requireVerifiedEmail: boolean }
}

const WORKER_MODES = ["shared", "worker", "server"] as const

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"])

/**
 * True when the database URL is unset or names this machine. Anything else is
 * treated as shared data: a process that forgot NODE_ENV=production must not
 * fall back to the development secrets against it.
 */
export function isLocalDatabase(url: string | undefined): boolean {
  if (!url) return true
  try {
    const parsed = new URL(url)
    // node-postgres lets ?host= (and libpq ?hostaddr=) override the URL's
    // host, so a URL that carries one is not taken as local, whatever it says.
    if (["host", "hostaddr"].some((name) => parsed.searchParams.has(name))) return false
    return LOCAL_HOSTS.has(parsed.hostname)
  } catch {
    return false
  }
}

/** Production, or a process pointed at a database that is not on this machine. */
export function isStrictEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "production" || !isLocalDatabase(env.DATABASE_URL?.trim() || undefined)
}

function positiveInt(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name]?.trim()
  if (!raw) return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a positive integer.`)
  return value
}

function required(env: NodeJS.ProcessEnv, name: string, problems: string[]): string | undefined {
  const value = env[name]?.trim()
  if (!value) problems.push(name)
  return value || undefined
}

export function readMedusaEnv(env: NodeJS.ProcessEnv = process.env): MedusaEnv {
  const production = env.NODE_ENV === "production"
  const databaseUrl = env.DATABASE_URL?.trim() || undefined
  const strict = production || !isLocalDatabase(databaseUrl)
  const missing: string[] = []

  const workerMode = (env.MEDUSA_WORKER_MODE?.trim() || "shared") as MedusaEnv["workerMode"]
  if (!WORKER_MODES.includes(workerMode)) {
    throw new Error(`MEDUSA_WORKER_MODE must be one of ${WORKER_MODES.join(", ")}.`)
  }

  const result: MedusaEnv = {
    production,
    strict,
    databaseUrl,
    directDatabaseUrl: env.DATABASE_URL_UNPOOLED?.trim() || undefined,
    dbPoolMax: positiveInt(env, "MEDUSA_DB_POOL_MAX", 10),
    infraPoolMax: positiveInt(env, "MEDUSA_INFRA_POOL_MAX", 8),
    // Shorter than Medusa's 1-day default: a staff bearer token cannot be
    // revoked before it expires: Medusa has no JWT revocation (docs/adr/0013-medusa-on-postgres-only.md).
    jwtExpiresIn: env.MEDUSA_JWT_EXPIRES_IN?.trim() || "8h",
    jobHeartbeatSeconds: Math.max(10, positiveInt(env, "MEDUSA_JOB_HEARTBEAT_SECONDS", 30)),
    jwtSecret: env.JWT_SECRET?.trim() || DEV_SECRET,
    cookieSecret: env.COOKIE_SECRET?.trim() || DEV_SECRET,
    // Development origins: apps/web (3000), Expo web (8081), the Medusa admin
    // served by this process (9000) and its Vite dev server (5173).
    storeCors: env.STORE_CORS?.trim() || "http://localhost:3000,http://localhost:8081",
    adminCors: env.ADMIN_CORS?.trim() || "http://localhost:9000,http://localhost:5173",
    authCors: env.AUTH_CORS?.trim() || "http://localhost:3000,http://localhost:8081,http://localhost:9000,http://localhost:5173",
    backendUrl: env.MEDUSA_BACKEND_URL?.trim() || undefined,
    workerMode,
    disableAdmin: env.MEDUSA_DISABLE_ADMIN === "true",
    // Development default: apps/web serves /payload-api on :3000, and Better
    // Auth sets iss and aud to that origin (docs/AUTH-CONTRACT.md).
    betterAuth: {
      jwksUrl: env.BETTER_AUTH_JWKS_URL?.trim() || "http://localhost:3000/payload-api/auth/jwks",
      issuer: env.BETTER_AUTH_ISSUER?.trim() || "http://localhost:3000",
      audience: env.BETTER_AUTH_AUDIENCE?.trim() || env.BETTER_AUTH_ISSUER?.trim() || "http://localhost:3000",
      // Medusa copies the email onto the customer for receipts and order
      // lookup, so it must be one Better Auth has verified. Development
      // without a mail sender cannot verify, so only strict mode requires it
      // unless BETTER_AUTH_REQUIRE_VERIFIED_EMAIL says otherwise
      // (docs/AUTH-CONTRACT.md, "Verification").
      requireVerifiedEmail:
        env.BETTER_AUTH_REQUIRE_VERIFIED_EMAIL?.trim() === "true" ||
        (env.BETTER_AUTH_REQUIRE_VERIFIED_EMAIL?.trim() !== "false" && (production || !isLocalDatabase(databaseUrl))),
    },
  }

  if (strict) {
    // docs/adr/0012-medusa-backend.md and 0013-medusa-on-postgres-only.md:
    // production runs on its own Neon database and nothing else (no Redis),
    // with real secrets and explicit CORS origins. A non-production process
    // against a remote database gets the same secret and CORS rules, so a
    // missing NODE_ENV never means forgeable JWTs.
    if (production) required(env, "DATABASE_URL", missing)
    // LISTEN cannot run through Neon's pooler (PgBouncer, transaction mode).
    if (databaseUrl && isPoolerUrl(databaseUrl)) required(env, "DATABASE_URL_UNPOOLED", missing)
    required(env, "JWT_SECRET", missing)
    required(env, "COOKIE_SECRET", missing)
    required(env, "STORE_CORS", missing)
    required(env, "ADMIN_CORS", missing)
    required(env, "AUTH_CORS", missing)
    // Customer sign-in trusts whatever these name, so production never falls
    // back to the localhost defaults.
    required(env, "BETTER_AUTH_JWKS_URL", missing)
    required(env, "BETTER_AUTH_ISSUER", missing)
    // The probe's routes take no authentication (src/infra-probe/enabled.ts).
    if (env.MEDUSA_INFRA_PROBE === "true") {
      throw new Error("MEDUSA_INFRA_PROBE is a test fixture and must not be set in production or against a remote database.")
    }
    const where = production ? "Medusa production" : "Medusa against a remote database"
    if (missing.length) throw new Error(`${where} is missing: ${missing.join(", ")}.`)
    if (result.jwtSecret === DEV_SECRET || result.cookieSecret === DEV_SECRET) {
      throw new Error(`JWT_SECRET and COOKIE_SECRET must not be the development default (${where}).`)
    }
  }

  return result
}

export type StripeOptions = { apiKey: string; webhookSecret?: string; capture: boolean }

/**
 * Stripe is registered only when STRIPE_API_KEY is set. Without
 * STRIPE_LIVE_MODE=true only test-mode keys (sk_test_ or rk_test_) are
 * accepted, so a live key pasted into a development .env takes no money.
 */
export function stripeOptions(env: NodeJS.ProcessEnv = process.env): StripeOptions | undefined {
  const apiKey = env.STRIPE_API_KEY?.trim()
  if (!apiKey) return undefined
  const testKey = apiKey.startsWith("sk_test_") || apiKey.startsWith("rk_test_")
  if (!testKey && env.STRIPE_LIVE_MODE !== "true") {
    throw new Error("STRIPE_API_KEY is not a test-mode key. Set STRIPE_LIVE_MODE=true to take real payments.")
  }
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET?.trim() || undefined
  // The Stripe provider only warns when the secret is missing, and every
  // webhook then fails verification (@medusajs/payment-stripe stripe-base.js).
  if (env.NODE_ENV === "production" && !webhookSecret) {
    throw new Error("Production Stripe needs STRIPE_WEBHOOK_SECRET.")
  }
  return {
    apiKey,
    webhookSecret,
    // Authorise at checkout, capture when the order ships (M4).
    capture: false,
  }
}

export type PayloadSyncOptions = { serverUrl?: string; apiKey?: string; userCollection: string }

/**
 * The Payload module's options (src/modules/payload). Both or neither of
 * PAYLOAD_SERVER_URL and PAYLOAD_API_KEY: with neither, the sync is off and
 * says so in the log. Production must reach Payload over https.
 */
export function payloadSyncOptions(env: NodeJS.ProcessEnv = process.env): PayloadSyncOptions {
  const serverUrl = env.PAYLOAD_SERVER_URL?.trim() || undefined
  const apiKey = env.PAYLOAD_API_KEY?.trim() || undefined
  if (Boolean(serverUrl) !== Boolean(apiKey)) {
    throw new Error("Set both PAYLOAD_SERVER_URL and PAYLOAD_API_KEY, or neither.")
  }
  if (serverUrl && env.NODE_ENV === "production" && !serverUrl.startsWith("https://")) {
    throw new Error("PAYLOAD_SERVER_URL must use https in production: the API key travels in a header.")
  }
  return { serverUrl, apiKey, userCollection: env.PAYLOAD_USER_COLLECTION?.trim() || "service-accounts" }
}
