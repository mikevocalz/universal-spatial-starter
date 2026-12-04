import type { BetterAuthClientPlugin } from 'better-auth/client';
import type { squareMerchant } from './plugin.ts';

export type { SquareConfigCheck, SquareOrganizationHealth } from './public-types.ts';
export type { SquarePublicStatus } from './service.ts';

/** Type-only server import: no Square secret, crypto or database in the browser. */
export function squareMerchantClient() {
  return {
    id: 'square-merchant',
    $InferServerPlugin: {} as ReturnType<typeof squareMerchant>,
    pathMethods: {
      '/square/connect': 'POST',
      '/square/refresh': 'POST',
      '/square/disconnect': 'POST',
      '/square/status': 'GET',
      '/square/locations': 'GET',
      '/square/merchant': 'GET',
      '/square/health': 'GET',
    },
  } satisfies BetterAuthClientPlugin;
}
