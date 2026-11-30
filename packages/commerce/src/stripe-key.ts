// Stripe publishable keys for the payment components. The web app passes
// `process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, the native app
// `process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` (both literal reads, so the
// bundlers inline them). A publishable key is not a secret, but a live one
// charges real cards, so this starter takes test keys only unless the app
// passes `allowLive: true` on purpose (docs/adr/0015-commerce-and-stripe-boundary.md).

export type StripeKeyConfig =
  | { readonly kind: 'ready'; readonly publishableKey: string; readonly mode: 'test' | 'live' }
  | { readonly kind: 'unconfigured'; readonly reason: string }
  | { readonly kind: 'invalid'; readonly reason: string };

export function readStripePublishableKey(value: string | undefined, { allowLive = false }: { allowLive?: boolean } = {}): StripeKeyConfig {
  const key = value?.trim();
  if (key === undefined || key === '') return { kind: 'unconfigured', reason: 'No Stripe publishable key is set; card payment is off.' };
  if (/^(sk|rk)_/.test(key)) return { kind: 'invalid', reason: 'That is a Stripe secret key. Only a publishable key (pk_test_...) belongs in an app bundle.' };
  if (key.startsWith('pk_test_')) return { kind: 'ready', publishableKey: key, mode: 'test' };
  if (key.startsWith('pk_live_')) {
    return allowLive
      ? { kind: 'ready', publishableKey: key, mode: 'live' }
      : { kind: 'invalid', reason: 'A live Stripe key is set, and this build takes test keys only. Use pk_test_... until launch.' };
  }
  return { kind: 'invalid', reason: 'A Stripe publishable key starts with pk_test_ or pk_live_.' };
}
