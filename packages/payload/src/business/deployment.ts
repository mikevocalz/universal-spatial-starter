import { resolveBusinessProfile, type BusinessProfile } from '@acme/app/business/capabilities';
import type { Env } from '../env.ts';

/**
 * The business this deployment serves, from `BUSINESS_SLUG`,
 * `BUSINESS_INDUSTRY`, `BUSINESS_ENABLE` and `BUSINESS_DISABLE`. The
 * deployment owns this configuration: request headers, params and user fields
 * never select it. Unset, it is the ATELIER furniture demo; invalid, it throws.
 */
export function readDeploymentBusiness(env: Env): BusinessProfile {
  return resolveBusinessProfile({
    slug: env.BUSINESS_SLUG,
    industry: env.BUSINESS_INDUSTRY,
    enable: env.BUSINESS_ENABLE,
    disable: env.BUSINESS_DISABLE,
  });
}
