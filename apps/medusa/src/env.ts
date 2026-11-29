// Server-only settings for the Medusa process. Nothing here is ever exposed
// under a NEXT_PUBLIC_ or EXPO_PUBLIC_ name; the storefronts only ever get a
// publishable key (pk_...), which Medusa designs to be public.

const DEV_SECRET = "supersecret"

export type MedusaEnv = {
  production: boolean
  databaseUrl: string | undefined
  redisUrl: string | undefined
  jwtSecret: string
  cookieSecret: string
  storeCors: string
  adminCors: string
  authCors: string
  backendUrl: string | undefined
  workerMode: "shared" | "worker" | "server"
  disableAdmin: boolean
}

const WORKER_MODES = ["shared", "worker", "server"] as const

function required(env: NodeJS.ProcessEnv, name: string, problems: string[]): string | undefined {
  const value = env[name]?.trim()
  if (!value) problems.push(name)
  return value || undefined
}

export function readMedusaEnv(env: NodeJS.ProcessEnv = process.env): MedusaEnv {
  const production = env.NODE_ENV === "production"
  const missing: string[] = []

  const workerMode = (env.MEDUSA_WORKER_MODE?.trim() || "shared") as MedusaEnv["workerMode"]
  if (!WORKER_MODES.includes(workerMode)) {
    throw new Error(`MEDUSA_WORKER_MODE must be one of ${WORKER_MODES.join(", ")}.`)
  }

  const result: MedusaEnv = {
    production,
    databaseUrl: env.DATABASE_URL?.trim() || undefined,
    redisUrl: env.REDIS_URL?.trim() || undefined,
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
  }

  if (production) {
    // docs/adr/0012-medusa-backend.md: production runs on its own Neon
    // database, with Redis, real secrets and explicit CORS origins.
    required(env, "DATABASE_URL", missing)
    required(env, "REDIS_URL", missing)
    required(env, "JWT_SECRET", missing)
    required(env, "COOKIE_SECRET", missing)
    required(env, "STORE_CORS", missing)
    required(env, "ADMIN_CORS", missing)
    required(env, "AUTH_CORS", missing)
    if (missing.length) throw new Error(`Medusa production is missing: ${missing.join(", ")}.`)
    if (result.jwtSecret === DEV_SECRET || result.cookieSecret === DEV_SECRET) {
      throw new Error("JWT_SECRET and COOKIE_SECRET must not be the development default in production.")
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
  return {
    apiKey,
    webhookSecret: env.STRIPE_WEBHOOK_SECRET?.trim() || undefined,
    // Authorise at checkout, capture when the order ships (M4).
    capture: false,
  }
}
