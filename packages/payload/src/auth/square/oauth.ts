import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';

export type SquareEnvironment = 'sandbox' | 'production';
export type SquareOAuthConfig = {
  environment: SquareEnvironment;
  clientId: string;
  clientSecret: string;
  /** Fixed URL registered in Square's developer dashboard. */
  redirectUri: string;
  /** Server-controlled list; never accept arbitrary scopes from a browser. */
  allowedScopes?: readonly string[];
};
export const SQUARE_API_VERSION = '2026-11-18';
export const squareReadScopes = ['MERCHANT_PROFILE_READ', 'ITEMS_READ', 'INVENTORY_READ', 'ORDERS_READ'] as const;
const origins: Record<SquareEnvironment, string> = {
  sandbox: 'https://connect.squareupsandbox.com',
  production: 'https://connect.squareup.com',
};

export class SquareProviderError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  constructor(status: number, code?: string) {
    super('Square API request failed');
    this.name = 'SquareProviderError';
    this.status = status;
    this.code = code;
  }
}

export function validateSquareURL(value: string, environment: SquareEnvironment): URL {
  const url = new URL(value);
  const local = environment === 'sandbox' && url.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((!local && url.protocol !== 'https:') || url.username || url.password || url.hash) {
    throw new Error('Square URLs must use HTTPS (localhost HTTP is sandbox-only)');
  }
  return url;
}

export function validateSquareConfig(config: SquareOAuthConfig): void {
  if (!Object.hasOwn(origins, config.environment) || !config.clientId.trim() || !config.clientSecret.trim()) {
    throw new Error('Invalid Square OAuth configuration');
  }
  const callback = validateSquareURL(config.redirectUri, config.environment);
  if (callback.search || !callback.pathname.endsWith('/square/callback')) {
    throw new Error('Register the fixed /square/callback endpoint with Square');
  }
  resolveSquareScopes(config);
}

/** Require profile-read for location discovery and live connection validation.
 * Extra read/write scopes must be explicitly allowed by the host AND requested by the seller. */
export function resolveSquareScopes(config: SquareOAuthConfig, requested: readonly string[] = []): string[] {
  const allowed = config.allowedScopes ?? ['MERCHANT_PROFILE_READ'];
  if (allowed.some((scope) => !/^[A-Z][A-Z0-9_]{1,79}$/.test(scope))) throw new Error('Invalid Square scope configuration');
  const scopes = [...new Set(['MERCHANT_PROFILE_READ', ...requested])].sort();
  if (scopes.some((scope) => !allowed.includes(scope))) throw new Error('Square permission not enabled');
  return scopes;
}

export function newSquareState(): string {
  return randomBytes(32).toString('base64url');
}
export function squareStateDigest(state: string): string {
  return createHash('sha256').update(state).digest('hex');
}

export function squareAuthorizationURL(config: SquareOAuthConfig, state: string, scopes: readonly string[] = []): string {
  validateSquareConfig(config);
  const url = new URL('/oauth2/authorize', origins[config.environment]);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    scope: resolveSquareScopes(config, scopes).join(' '),
    session: config.environment === 'sandbox' ? 'true' : 'false',
    state,
    redirect_uri: config.redirectUri,
  }).toString();
  return url.toString();
}

const tokenSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  merchant_id: z.string().min(1),
  expires_at: z.iso.datetime({ offset: true }),
});
export type SquareToken = z.infer<typeof tokenSchema>;
// A refresh response may omit refresh_token; the caller keeps the one it sent.
const refreshSchema = tokenSchema.extend({ refresh_token: z.string().min(1).optional() });
const introspectionSchema = z.object({
  client_id: z.string().min(1), merchant_id: z.string().min(1),
  expires_at: z.iso.datetime({ offset: true }), scopes: z.array(z.string()),
});
const locationSchema = z.object({
  id: z.string().min(1), name: z.string().optional(),
  status: z.string().optional(), currency: z.string().optional(), timezone: z.string().optional(),
});
export type SquareLocation = z.infer<typeof locationSchema>;
const merchantSchema = z.object({ id: z.string().min(1), business_name: z.string().optional(), country: z.string(),
  currency: z.string().optional(), status: z.string().optional(), main_location_id: z.string().optional() });
export type SquareMerchantProfile = z.infer<typeof merchantSchema>;

function safeErrorCode(payload: unknown): string | undefined {
  const result = z.object({ errors: z.array(z.object({ code: z.string().regex(/^[A-Z_]{1,80}$/) })) }).safeParse(payload);
  if (result.success) return result.data.errors[0]?.code;
  return undefined;
}

/** Fixed provider origin, timeout, no redirects, no raw error body or credentials in errors. */
async function squareJSON<T>(config: SquareOAuthConfig, path: string, schema: z.ZodType<T>, options: {
  method: 'GET' | 'POST'; body?: Record<string, unknown>; authorization?: string; request?: typeof fetch;
}): Promise<T> {
  const request = options.request ?? fetch;
  const response = await request(new URL(path, origins[config.environment]), {
    method: options.method,
    headers: {
      'Content-Type': 'application/json', 'Square-Version': SQUARE_API_VERSION,
      ...(options.authorization === undefined ? {} : { Authorization: options.authorization }),
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    redirect: 'error', signal: AbortSignal.timeout(10_000),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new SquareProviderError(response.status, safeErrorCode(payload));
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new Error('Invalid Square API response');
  return parsed.data;
}

export function exchangeSquareCode(config: SquareOAuthConfig, code: string, request: typeof fetch = fetch): Promise<SquareToken> {
  return squareJSON(config, '/oauth2/token', tokenSchema, {
    method: 'POST', request, body: {
      client_id: config.clientId, client_secret: config.clientSecret,
      code, grant_type: 'authorization_code', redirect_uri: config.redirectUri,
    },
  });
}
export async function refreshSquareToken(config: SquareOAuthConfig, refreshToken: string, request: typeof fetch = fetch): Promise<SquareToken> {
  const token = await squareJSON(config, '/oauth2/token', refreshSchema, {
    method: 'POST', request, body: {
      client_id: config.clientId, client_secret: config.clientSecret,
      refresh_token: refreshToken, grant_type: 'refresh_token', redirect_uri: config.redirectUri,
    },
  });
  return { ...token, refresh_token: token.refresh_token ?? refreshToken };
}
/** Scopes a staff device's Mobile Payments SDK needs: location lookup and in-person card payments
 * (https://developer.squareup.com/docs/mobile-payments-sdk/ios/configure-authorize). */
export const squareDeviceScopes = ['MERCHANT_PROFILE_READ', 'PAYMENTS_WRITE', 'PAYMENTS_WRITE_IN_PERSON'] as const;
/** A 24-hour access token holding only `scopes`, minted from the grant's refresh token (ObtainToken with
 * `short_lived: true` and `scopes`: https://developer.squareup.com/reference/square/o-auth-api/obtain-token).
 * In the code flow the refresh token is multi-use and comes back unchanged, and one refresh token can back
 * several active access tokens (https://developer.squareup.com/docs/oauth-api/overview), so the stored grant
 * is untouched. Square still echoes the refresh token; it is dropped here and never returned. */
export async function mintShortLivedSquareToken(config: SquareOAuthConfig, refreshToken: string, scopes: readonly string[], request: typeof fetch = fetch) {
  const token = await squareJSON(config, '/oauth2/token', refreshSchema, {
    method: 'POST', request, body: {
      client_id: config.clientId, client_secret: config.clientSecret,
      refresh_token: refreshToken, grant_type: 'refresh_token', short_lived: true, scopes: [...scopes],
    },
  });
  return { access_token: token.access_token, merchant_id: token.merchant_id, expires_at: token.expires_at };
}
export async function inspectSquareToken(config: SquareOAuthConfig, token: Pick<SquareToken, 'access_token' | 'merchant_id'>, request: typeof fetch = fetch) {
  const result = await squareJSON(config, '/oauth2/token/status', introspectionSchema, {
    method: 'POST', request, authorization: 'Bearer ' + token.access_token,
  });
  if (result.client_id !== config.clientId || result.merchant_id !== token.merchant_id) throw new Error('Square token identity mismatch');
  return result;
}
export async function listSquareLocations(config: SquareOAuthConfig, accessToken: string, request: typeof fetch = fetch): Promise<SquareLocation[]> {
  const result = await squareJSON(config, '/v2/locations', z.object({ locations: z.array(locationSchema).default([]) }), {
    method: 'GET', request, authorization: 'Bearer ' + accessToken,
  });
  return result.locations;
}
export async function getSquareMerchant(config: SquareOAuthConfig, token: SquareToken, request: typeof fetch = fetch): Promise<SquareMerchantProfile> {
  const result = await squareJSON(config, '/v2/merchants/me', z.object({ merchant: merchantSchema }), {
    method: 'GET', request, authorization: 'Bearer ' + token.access_token,
  });
  if (result.merchant.id !== token.merchant_id) throw new Error('Square merchant identity mismatch');
  return result.merchant;
}
/** Revoke the complete application grant, not just a single short-lived access token. */
export async function revokeSquareMerchant(config: SquareOAuthConfig, merchantId: string, request: typeof fetch = fetch): Promise<void> {
  const result = await squareJSON(config, '/oauth2/revoke', z.object({ success: z.boolean() }), {
    method: 'POST', request, authorization: 'Client ' + config.clientSecret,
    body: { client_id: config.clientId, merchant_id: merchantId, revoke_only_access_token: false },
  });
  if (!result.success) throw new Error('Square did not confirm revocation');
}
