import type { AppEnv } from '@acme/observability';
import { checkRevenueCatKey, describeKeyProblem } from './key-policy.ts';
import type { BillingStatus, BillingSurface } from './types.ts';

export type AdapterPlan =
  | { readonly kind: 'revenuecat'; readonly surface: 'app_store' | 'play_store' | 'web_billing'; readonly apiKey: string }
  | { readonly kind: 'unavailable'; readonly surface: BillingSurface; readonly status: Exclude<BillingStatus, 'configuring'>; readonly reason: string; readonly warn: boolean };

/**
 * Decides which adapter a build gets. Pure, so the matrix is tested:
 * headset hosts never load a store SDK; a missing key is `unconfigured`; a
 * key that is present but wrong for this build is `error`, with a warning
 * that names the variable and never the value.
 */
export function planAdapter({
  surface,
  key,
  envVar,
  appEnv,
}: {
  surface: BillingSurface;
  key: string | undefined;
  envVar: string;
  appEnv: AppEnv;
}): AdapterPlan {
  if (surface === 'xr_account_only') {
    return {
      kind: 'unavailable',
      surface,
      status: 'ready',
      reason: 'This headset build has no store billing. Membership is read from the signed-in account.',
      warn: false,
    };
  }
  if (surface === 'none') return { kind: 'unavailable', surface, status: 'unconfigured', reason: 'Billing is not supported on this platform.', warn: true };
  const check = checkRevenueCatKey(surface, key, appEnv);
  if (!check.ok) {
    return {
      kind: 'unavailable',
      surface,
      status: check.reason === 'missing' ? 'unconfigured' : 'error',
      reason: describeKeyProblem(check.reason, envVar),
      warn: true,
    };
  }
  return { kind: 'revenuecat', surface, apiKey: check.key };
}
