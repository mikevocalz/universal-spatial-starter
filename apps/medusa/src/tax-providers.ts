import { readMedusaEnv, stripeOptions } from "./env"

// The Tax Module names a provider tp_<identifier>_<id> (@medusajs/tax
// dist/loaders/providers.js). src/modules/stripe-tax has identifier
// "stripe-tax" and medusa-config.ts registers it with id "stripe".
export const STRIPE_TAX_PROVIDER_ID = "tp_stripe-tax_stripe"
export const SYSTEM_TAX_PROVIDER_ID = "tp_system"

/** Stripe Tax shares the Stripe account's key. Registered only when STRIPE_API_KEY is set. */
export function stripeTaxOptions(env: NodeJS.ProcessEnv = process.env): { apiKey: string } | undefined {
  const stripe = stripeOptions(env)
  return stripe ? { apiKey: stripe.apiKey } : undefined
}

/**
 * The provider the US tax region uses. Stripe Tax whenever STRIPE_API_KEY is
 * set. Without it, Medusa's system provider, and only on a local development
 * or test database: anywhere else a missing key would mean charging no tax.
 */
export function taxProviderId(env: NodeJS.ProcessEnv = process.env): string {
  if (stripeTaxOptions(env)) return STRIPE_TAX_PROVIDER_ID
  if (readMedusaEnv(env).strict) {
    throw new Error("Set STRIPE_API_KEY: outside local development the US tax region needs Stripe Tax.")
  }
  return SYSTEM_TAX_PROVIDER_ID
}
