// Server entry point. Keep separate from client.ts.
export { squareMerchant, type SquarePluginOptions } from './plugin.ts';
export { createSquareMerchantService, type SquareServiceOptions, type SquarePublicStatus, type SquareHealth, type SquareHealthDiagnostics, REFRESH_INTERVAL_MS, RENEWAL_OVERDUE_MS } from './service.ts';
export { createSquareTokenCipher, type SquareTokenCipher } from './crypto.ts';
export { createSquarePostgresStore, squarePostgresDatabase, type SquareDatabase, type SquarePgPool } from './postgres.ts';
export { createSquareWebhookHandler, verifySquareWebhook } from './webhook.ts';
export { SQUARE_API_VERSION, squareReadScopes, type SquareOAuthConfig, type SquareLocation, type SquareMerchantProfile } from './oauth.ts';
export type { SquareConnectionStore, MerchantActor, SquareStoreHealth, SquareHealthWindow, SquareOrganizationSignals } from './store.ts';
export type { SquareConfigCheck, SquareOrganizationHealth } from './public-types.ts';

export { createSquareOrganizationAuthorizer } from './authorization.ts';
