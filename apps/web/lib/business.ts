import { notFound } from 'next/navigation';
import type { BusinessModule } from '@acme/app/business/capabilities';
import { readDeploymentBusiness } from '@acme/payload/business';

/**
 * The business this deployment serves: the same `BUSINESS_*` settings, read
 * by the same function, as the Payload server mounted under /payload-api.
 */
export const webBusiness = readDeploymentBusiness(process.env);

/**
 * Called first in the layout of every route that belongs to an optional
 * module: when the business has the module off, the route answers 404, so a
 * typed or remembered address reaches nothing the navigation hides.
 * `lib/business-routes.test.ts` checks every such route calls it.
 */
export function requireBusinessModule(module: BusinessModule): void {
  if (!webBusiness.modules.includes(module)) notFound();
}
