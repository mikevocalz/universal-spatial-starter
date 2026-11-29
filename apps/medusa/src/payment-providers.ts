import { stripeOptions } from "./env"

// Medusa names a payment provider pp_<provider identifier>_<id from medusa-config>.
export const STRIPE_PROVIDER_ID = "pp_stripe_stripe"
// Medusa's built-in manual provider: it authorises without taking money.
export const SYSTEM_PROVIDER_ID = "pp_system_default"

/**
 * The providers the US region offers. Stripe whenever STRIPE_API_KEY is set.
 * The system provider only outside production: there it would let a cart
 * complete without payment.
 */
export function regionPaymentProviders(env: NodeJS.ProcessEnv = process.env): string[] {
  const providers: string[] = []
  if (stripeOptions(env)) providers.push(STRIPE_PROVIDER_ID)
  if (env.NODE_ENV !== "production") providers.push(SYSTEM_PROVIDER_ID)
  if (!providers.length) {
    throw new Error("Production needs STRIPE_API_KEY: no payment provider would be left on the region.")
  }
  return providers
}
