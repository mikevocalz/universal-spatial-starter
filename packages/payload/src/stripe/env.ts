// Stripe settings for the Better Auth Stripe plugin (docs/adr/0015). This
// repo's Stripe code owns customers only: Medusa owns PaymentIntents and the
// payment webhook, RevenueCat owns Studio+.
//
//   STRIPE_SECRET_KEY                   sk_test_... (or rk_test_... restricted)
//   STRIPE_WEBHOOKS_SIGNING_SECRET      whsec_... of the /payload-api/auth/stripe/webhook endpoint
//   STRIPE_CREATE_CUSTOMER_ON_SIGN_UP   "true" creates the customer at sign-up; otherwise at first checkout
//   STRIPE_ALLOW_LIVE_MODE              "true" accepts live keys; unset, a live key keeps Stripe off
//
// Nothing here logs or returns a key.
import { clean, type Env } from '../env.ts';

export type StripeEnv =
  | {
      readonly status: 'configured';
      readonly secretKey: string;
      readonly webhookSecret: string;
      readonly mode: 'test' | 'live';
      readonly createCustomerOnSignUp: boolean;
    }
  | { readonly status: 'unconfigured'; readonly reason: string }
  | { readonly status: 'invalid'; readonly reason: string };

export function readStripeEnv(env: Env): StripeEnv {
  const secretKey = clean(env.STRIPE_SECRET_KEY);
  const webhookSecret = clean(env.STRIPE_WEBHOOKS_SIGNING_SECRET);
  if (secretKey === undefined && webhookSecret === undefined) {
    return { status: 'unconfigured', reason: 'STRIPE_SECRET_KEY and STRIPE_WEBHOOKS_SIGNING_SECRET are not set.' };
  }
  if (secretKey === undefined || webhookSecret === undefined) {
    return { status: 'invalid', reason: 'Set both STRIPE_SECRET_KEY and STRIPE_WEBHOOKS_SIGNING_SECRET, or neither.' };
  }
  const mode = /^(sk|rk)_test_/.test(secretKey) ? 'test' : /^(sk|rk)_live_/.test(secretKey) ? 'live' : undefined;
  if (mode === undefined) return { status: 'invalid', reason: 'STRIPE_SECRET_KEY must be a secret (sk_) or restricted (rk_) key.' };
  if (mode === 'live' && clean(env.STRIPE_ALLOW_LIVE_MODE) !== 'true') {
    return { status: 'invalid', reason: 'STRIPE_SECRET_KEY is a live key and STRIPE_ALLOW_LIVE_MODE is not "true". This starter runs Stripe in test mode.' };
  }
  if (!webhookSecret.startsWith('whsec_')) return { status: 'invalid', reason: 'STRIPE_WEBHOOKS_SIGNING_SECRET must be a webhook signing secret (whsec_...).' };
  return { status: 'configured', secretKey, webhookSecret, mode, createCustomerOnSignUp: clean(env.STRIPE_CREATE_CUSTOMER_ON_SIGN_UP) === 'true' };
}
