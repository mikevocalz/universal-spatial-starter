// RevenueCat settings for the webhook and the subscriber refetch
// (docs/adr/0016-entitlements-and-billing-sync.md).
//
//   REVENUECAT_WEBHOOK_AUTH_HEADER  the exact Authorization header value set on
//                                   the RevenueCat webhook (a long random string)
//   REVENUECAT_SECRET_API_KEY       a v1 secret API key (sk_...), server-only,
//                                   used to read subscribers back from RevenueCat
//   REVENUECAT_ALLOW_SANDBOX        "true" or "false". Unset: false when
//                                   NODE_ENV is production, true elsewhere
//
// Nothing here logs or returns a key.
import { clean, type Env } from '../env.ts';

export type RevenueCatEnv =
  | {
      readonly status: 'configured';
      readonly authHeader: string;
      readonly secretApiKey: string;
      /** Whether sandbox events and purchases count on this server. */
      readonly allowSandbox: boolean;
    }
  | { readonly status: 'unconfigured'; readonly reason: string }
  | { readonly status: 'invalid'; readonly reason: string };

/** Shortest auth header accepted; RevenueCat sends it verbatim, so it is the only secret on the request. */
export const MIN_AUTH_HEADER_LENGTH = 32;

/** Whether sandbox data counts, from REVENUECAT_ALLOW_SANDBOX and NODE_ENV. */
export function allowSandboxFrom(env: Env): boolean {
  const flag = clean(env.REVENUECAT_ALLOW_SANDBOX);
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return env.NODE_ENV !== 'production';
}

export function readRevenueCatEnv(env: Env): RevenueCatEnv {
  const authHeader = clean(env.REVENUECAT_WEBHOOK_AUTH_HEADER);
  const secretApiKey = clean(env.REVENUECAT_SECRET_API_KEY);
  if (authHeader === undefined && secretApiKey === undefined) {
    return { status: 'unconfigured', reason: 'REVENUECAT_WEBHOOK_AUTH_HEADER and REVENUECAT_SECRET_API_KEY are not set.' };
  }
  if (authHeader === undefined || secretApiKey === undefined) {
    return { status: 'invalid', reason: 'Set both REVENUECAT_WEBHOOK_AUTH_HEADER and REVENUECAT_SECRET_API_KEY, or neither.' };
  }
  if (authHeader.length < MIN_AUTH_HEADER_LENGTH) {
    return { status: 'invalid', reason: `REVENUECAT_WEBHOOK_AUTH_HEADER must be at least ${MIN_AUTH_HEADER_LENGTH} characters.` };
  }
  if (!secretApiKey.startsWith('sk_')) {
    return { status: 'invalid', reason: 'REVENUECAT_SECRET_API_KEY must be a RevenueCat secret API key (sk_...). Public SDK keys cannot read subscribers.' };
  }
  const flag = clean(env.REVENUECAT_ALLOW_SANDBOX);
  if (flag !== undefined && flag !== 'true' && flag !== 'false') return { status: 'invalid', reason: 'REVENUECAT_ALLOW_SANDBOX must be "true" or "false".' };
  return { status: 'configured', authHeader, secretApiKey, allowSandbox: allowSandboxFrom(env) };
}
