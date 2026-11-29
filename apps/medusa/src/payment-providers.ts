import { readMedusaEnv, stripeOptions } from "./env"

// Medusa names a payment provider pp_<provider identifier>_<id from medusa-config>.
export const STRIPE_PROVIDER_ID = "pp_stripe_stripe"
// Medusa's built-in manual provider: it authorises without taking money.
export const SYSTEM_PROVIDER_ID = "pp_system_default"

/**
 * The providers the US region offers. Stripe whenever STRIPE_API_KEY is set.
 * The system provider only on a local development database: in production,
 * or against any remote database, it would let a cart complete without payment.
 */
export function regionPaymentProviders(env: NodeJS.ProcessEnv = process.env): string[] {
  const providers: string[] = []
  if (stripeOptions(env)) providers.push(STRIPE_PROVIDER_ID)
  if (!readMedusaEnv(env).strict) providers.push(SYSTEM_PROVIDER_ID)
  if (!providers.length) {
    throw new Error("Set STRIPE_API_KEY: outside local development no payment provider would be left on the region.")
  }
  return providers
}
