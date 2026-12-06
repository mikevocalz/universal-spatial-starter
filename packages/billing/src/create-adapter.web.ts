import { getAppEnv } from '@acme/observability/app-env';
import { warnOnce } from './dev-warning.ts';
import { revenueCatKey } from './env.web.ts';
import { STUDIO_PLUS, type PlanConfig } from './plans.ts';
import { planAdapter } from './select-adapter.ts';
import type { BillingAdapter } from './types.ts';
import { createUnavailableAdapter } from './unavailable-adapter.ts';

/**
 * Browsers, including a headset's browser: RevenueCat Web Billing. The SDK
 * module loads only when a key matches the deployment.
 */
export async function createBillingAdapter({ plan = STUDIO_PLUS }: { plan?: PlanConfig } = {}): Promise<BillingAdapter> {
  const { key, envVar } = revenueCatKey();
  // Preview builds also use NODE_ENV=production. Only a production deployment may charge.
  const liveHost = process.env.NEXT_PUBLIC_REVENUECAT_LIVE_HOST === 'true';
  const appEnv = getAppEnv();
  const decided = planAdapter({ surface: 'web_billing', key, envVar, appEnv: !liveHost && appEnv === 'production' ? 'staging' : appEnv });
  if (decided.kind === 'unavailable') {
    if (decided.warn) warnOnce(decided.reason, process.env.NODE_ENV !== 'production');
    return createUnavailableAdapter({ surface: decided.surface, status: decided.status, reason: decided.reason });
  }
  const { createRevenueCatWebAdapter } = await import('./revenuecat-web.ts');
  return createRevenueCatWebAdapter({ apiKey: decided.apiKey, plan });
}
