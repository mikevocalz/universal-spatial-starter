// Which delivery providers this process may offer, from server-side settings.
// Credentials live in the server environment only (never in Payload, the
// storefronts or the database), and a provider without a complete set is not
// registered at all: no quote, no shipping option price, no webhook.
//
// Test mode only. UBER_DIRECT_MODE must say "test"; there is no live setting
// in this build, so a production dispatch cannot be switched on by mistake.
// Uber's test credentials use a sandbox that "won't generate real-world
// deliveries" (https://developer.uber.com/docs/deliveries/get-started), and the
// client refuses any response that says live_mode: true (./uber-direct.ts).
import { createHmac } from "node:crypto"

import { isStrictEnv } from "../../env"

export const UBER_DIRECT_ENV = [
  "UBER_DIRECT_CLIENT_ID",
  "UBER_DIRECT_CLIENT_SECRET",
  "UBER_DIRECT_CUSTOMER_ID",
  "UBER_DIRECT_WEBHOOK_SIGNING_KEY",
] as const

export type UberDirectConfig = {
  mode: "test"
  clientId: string
  clientSecret: string
  customerId: string
  webhookSigningKey: string
  /** Overridden only by the integration suite's local test double. */
  apiBaseUrl?: string
  tokenUrl?: string
}

function read(env: NodeJS.ProcessEnv, name: string): string | undefined {
  return env[name]?.trim() || undefined
}

/**
 * Uber Direct settings, or undefined when none are set. A partial set, or a
 * mode other than "test", stops the process: half-configured credentials
 * would otherwise fail at the customer's checkout instead of at boot.
 */
export function uberDirectConfig(env: NodeJS.ProcessEnv = process.env): UberDirectConfig | undefined {
  const values = Object.fromEntries(UBER_DIRECT_ENV.map((name) => [name, read(env, name)]))
  const missing = UBER_DIRECT_ENV.filter((name) => !values[name])
  if (missing.length === UBER_DIRECT_ENV.length) return undefined
  if (missing.length) throw new Error(`Uber Direct is partly configured; also set ${missing.join(", ")} or unset the others.`)
  if (read(env, "UBER_DIRECT_MODE") !== "test") {
    throw new Error('Set UBER_DIRECT_MODE=test. This build dispatches Uber Direct test deliveries only; live dispatch is not available.')
  }
  const apiBaseUrl = read(env, "UBER_DIRECT_API_BASE_URL")
  const tokenUrl = read(env, "UBER_DIRECT_TOKEN_URL")
  if ((apiBaseUrl || tokenUrl) && (env.NODE_ENV !== "test" || isStrictEnv(env))) {
    // Pointing the client elsewhere would send the client secret there.
    throw new Error("UBER_DIRECT_API_BASE_URL and UBER_DIRECT_TOKEN_URL are for the local test suite only.")
  }
  return {
    mode: "test",
    clientId: values.UBER_DIRECT_CLIENT_ID!,
    clientSecret: values.UBER_DIRECT_CLIENT_SECRET!,
    customerId: values.UBER_DIRECT_CUSTOMER_ID!,
    webhookSigningKey: values.UBER_DIRECT_WEBHOOK_SIGNING_KEY!,
    ...(apiBaseUrl ? { apiBaseUrl } : {}),
    ...(tokenUrl ? { tokenUrl } : {}),
  }
}

/** The merchant's own drivers: no external credentials, on when DELIVERY_OWN_DRIVER_ENABLED=true. */
export function ownDriverEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return read(env, "DELIVERY_OWN_DRIVER_ENABLED") === "true"
}

/**
 * The key that signs delivery quotes handed to a cart (./quote-token.ts).
 * DELIVERY_QUOTE_SECRET when set; otherwise derived from JWT_SECRET, which
 * src/env.ts already requires outside local development. A derived key is
 * never the JWT secret itself.
 */
export function deliveryQuoteSecret(env: NodeJS.ProcessEnv = process.env): string {
  const explicit = read(env, "DELIVERY_QUOTE_SECRET")
  if (explicit) return explicit
  const jwt = read(env, "JWT_SECRET") ?? "supersecret"
  return createHmac("sha256", jwt).update("atelier-delivery-quote-v1").digest("hex")
}

export type ProviderAvailability = { provider: "uber-direct" | "own-driver"; enabled: boolean; mode: "test" | "internal" | "off"; missing: string[] }

/** What the provider setup page shows: never a value, only which names are missing. */
export function providerAvailability(env: NodeJS.ProcessEnv = process.env): ProviderAvailability[] {
  let uber: ProviderAvailability
  try {
    const config = uberDirectConfig(env)
    uber = config
      ? { provider: "uber-direct", enabled: true, mode: "test", missing: [] }
      : { provider: "uber-direct", enabled: false, mode: "off", missing: [...UBER_DIRECT_ENV, "UBER_DIRECT_MODE"] }
  } catch {
    uber = { provider: "uber-direct", enabled: false, mode: "off", missing: UBER_DIRECT_ENV.filter((name) => !read(env, name)) }
  }
  const own = ownDriverEnabled(env)
  return [uber, { provider: "own-driver", enabled: own, mode: own ? "internal" : "off", missing: own ? [] : ["DELIVERY_OWN_DRIVER_ENABLED"] }]
}
