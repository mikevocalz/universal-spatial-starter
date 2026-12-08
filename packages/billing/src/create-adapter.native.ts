import { Platform } from 'react-native';
import { getXRHost } from '@acme/spatial/xr-host';
import { getAppEnv } from '@acme/observability/app-env';
import { warnOnce } from './dev-warning.ts';
import { revenueCatKey } from './env.native.ts';
import { STUDIO_PLUS, type PlanConfig } from './plans.ts';
import { planAdapter } from './select-adapter.ts';
import { resolveBillingSurface } from './surface.ts';
import type { BillingAdapter } from './types.ts';
import { createUnavailableAdapter } from './unavailable-adapter.ts';

/**
 * iOS and Android. Meta Horizon OS and PICO builds are Android too, so the
 * XR host decides before the platform does: they never load the Play Billing
 * path (docs/adr/0014).
 */
export async function createBillingAdapter({ plan = STUDIO_PLUS }: { plan?: PlanConfig } = {}): Promise<BillingAdapter> {
  if (process.env.EXPO_PUBLIC_ATELIER_DEMO === 'true') return createUnavailableAdapter({ surface: 'none', status: 'unconfigured', reason: 'Demo checkout uses a simulated card.' });
  const surface = resolveBillingSurface({ platform: Platform.OS, xrHost: getXRHost() });
  const { key, envVar } = revenueCatKey();
  const decided = planAdapter({ surface, key, envVar, appEnv: getAppEnv() });
  if (decided.kind === 'unavailable' || decided.surface === 'web_billing') {
    const reason = decided.kind === 'unavailable' ? decided.reason : 'Web Billing does not run in the native app.';
    if (decided.kind === 'unavailable' && decided.warn) warnOnce(reason, __DEV__);
    return createUnavailableAdapter({ surface, status: decided.kind === 'unavailable' ? decided.status : 'error', reason });
  }
  const { createRevenueCatNativeAdapter } = await import('./revenuecat-native.ts');
  return createRevenueCatNativeAdapter({ apiKey: decided.apiKey, surface: decided.surface, plan });
}
