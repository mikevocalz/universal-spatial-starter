import type { AppEnv } from '@acme/observability';
import type { BillingSurface } from './types.ts';

export type KeyCheck =
  | { readonly ok: true; readonly key: string; readonly testStore: boolean }
  | { readonly ok: false; readonly reason: 'missing' | 'secret_key' | 'wrong_platform' | 'production_web_key' | 'test_store_outside_dev' };

const SECRET_PREFIXES = ['sk_', 'atk_'];
const PLATFORM_PREFIX: Partial<Record<BillingSurface, string>> = {
  app_store: 'appl_',
  play_store: 'goog_',
  // RevenueCat Billing sandbox keys. A plain `rcb_` key charges real cards.
  web_billing: 'rcb_sb_',
};

/**
 * Accepts a RevenueCat public SDK key for one surface, or says why not.
 *
 * - Secret keys (`sk_`, `atk_`) never belong in a client bundle; refusing them
 *   here stops a pasted secret from shipping.
 * - Web takes sandbox keys only (`rcb_sb_`). The starter never takes real
 *   payments on the web; going live is a reviewed code change
 *   (docs/billing/revenuecat.md, "Going live").
 * - Native `appl_` / `goog_` keys are the same for sandbox and production; the
 *   store decides (TestFlight and development builds use sandbox accounts).
 * - Test Store keys (`test_`) work in development builds only. RevenueCat
 *   deliberately crashes release builds that carry one.
 */
export function checkRevenueCatKey(surface: BillingSurface, raw: string | undefined | null, appEnv: AppEnv): KeyCheck {
  const key = raw?.trim() ?? '';
  if (!key) return { ok: false, reason: 'missing' };
  if (SECRET_PREFIXES.some((prefix) => key.startsWith(prefix))) return { ok: false, reason: 'secret_key' };
  if (key.startsWith('test_')) {
    return appEnv === 'development' ? { ok: true, key, testStore: true } : { ok: false, reason: 'test_store_outside_dev' };
  }
  if (surface === 'web_billing' && key.startsWith('rcb_') && !key.startsWith('rcb_sb_')) return { ok: false, reason: 'production_web_key' };
  const prefix = PLATFORM_PREFIX[surface];
  if (!prefix || !key.startsWith(prefix)) return { ok: false, reason: 'wrong_platform' };
  return { ok: true, key, testStore: false };
}

/** One line for the dev warning; names the env var, never the key. */
export function describeKeyProblem(reason: Exclude<KeyCheck, { ok: true }>['reason'], envVar: string): string {
  switch (reason) {
    case 'missing':
      return `${envVar} is not set. Membership runs in its unconfigured state.`;
    case 'secret_key':
      return `${envVar} holds a RevenueCat secret key. Use the public SDK key; secret keys stay on the server.`;
    case 'wrong_platform':
      return `${envVar} is not a RevenueCat public key for this platform.`;
    case 'production_web_key':
      return `${envVar} is a production RevenueCat Billing key. This starter accepts sandbox keys (rcb_sb_) only.`;
    case 'test_store_outside_dev':
      return `${envVar} is a Test Store key. Test Store keys work in development builds only.`;
  }
}
