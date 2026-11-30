import { isStrictEnv, stripeOptions } from "./env"

// The Tax Module names a provider tp_<identifier>_<id> (@medusajs/tax
// dist/loaders/providers.js). src/modules/stripe-tax has identifier
// "stripe-tax" and medusa-config.ts registers it with id "stripe".
export const STRIPE_TAX_PROVIDER_ID = "tp_stripe-tax_stripe"
export const SYSTEM_TAX_PROVIDER_ID = "tp_system"

/** A fresh Stripe payment sandbox can be used without activating Stripe Tax. */
export function stripeTaxOptions(env: NodeJS.ProcessEnv = process.env): { apiKey: string } | undefined {
  const localFallback = env.MEDUSA_STRIPE_TAX_LOCAL_FALLBACK === "true"
  if (localFallback && (isStrictEnv(env) || /^(sk|rk)_live_/.test(env.STRIPE_API_KEY?.trim() ?? ""))) {
    throw new Error("MEDUSA_STRIPE_TAX_LOCAL_FALLBACK must not be used with hosted data or a live Stripe key.")
  }
  const stripe = stripeOptions(env)
  return stripe && !localFallback ? { apiKey: stripe.apiKey } : undefined
}

/**
 * The provider the US tax region uses. Only local development and isolated
 * tests may use Medusa's system provider. Hosted environments still require
 * Stripe Tax, even if the local override is accidentally deployed.
 */
export function taxProviderId(env: NodeJS.ProcessEnv = process.env): string {
  if (stripeTaxOptions(env)) return STRIPE_TAX_PROVIDER_ID
  if (isStrictEnv(env)) {
    throw new Error("Set STRIPE_API_KEY: outside local development the US tax region needs Stripe Tax.")
  }
  return SYSTEM_TAX_PROVIDER_ID
}
