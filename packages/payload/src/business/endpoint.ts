import type { Endpoint } from 'payload';
import type { BusinessProfile } from '@acme/app/business/capabilities';

/**
 * `GET /payload-api/business-capabilities`: the deployment's public profile.
 * It answers the same for every caller; headers, cookies and query strings
 * cannot select another business.
 */
export function businessCapabilitiesEndpoint(business: BusinessProfile): Endpoint {
  const body = { slug: business.slug, industry: business.industry, modules: business.modules };
  return {
    path: '/business-capabilities',
    method: 'get',
    handler: () => Response.json(body, { headers: { 'Cache-Control': 'no-store' } }),
  };
}
