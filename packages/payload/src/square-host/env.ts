import { z } from 'zod';
import { createSquareTokenCipher } from '../auth/square/crypto.ts';
import { validateSquareConfig, type SquareOAuthConfig } from '../auth/square/oauth.ts';
import { clean, publicLeaks, type Env } from '../env.ts';

export const SQUARE_AUTH_PATH = '/payload-api/auth/square';
export const SQUARE_WEBHOOK_PATH = '/payload-api/square/webhook';
export const SQUARE_REFRESH_PATH = '/payload-api/square/refresh-due';
export const SQUARE_ACCESS_TOKEN_PATH = '/payload-api/square/access-token';
export const SQUARE_DEVICE_TOKEN_PATH = '/payload-api/square/device-token';
export const SQUARE_SETTINGS_PATH = '/account/square';
export const SQUARE_SCHEMA = 'square_private';

export type SquareHostConfig = {
  oauth: SquareOAuthConfig;
  databaseURL: string;
  databaseRole: string;
  keyring: { activeKeyId: string; keys: Record<string, Uint8Array> };
  returnURL: string;
  webhookURL: string;
  webhookKey: string;
  refreshSecret: string;
  /** Bearer secret for the server-to-server access-token and device-token routes; undefined keeps both closed. */
  serviceSecret: string | undefined;
};

/** The starter never silently enables Square from a partially configured key.
 * Only sandbox is enabled by this release candidate. Production needs a
 * separate release decision, and never reads a native/public app secret. */
export function readSquareHostEnv(env: Env): SquareHostConfig | undefined {
  if (env.SQUARE_ENABLED !== 'true') return undefined;
  if (publicLeaks(env).length) throw new Error('Server-only Square configuration must not be public');
  const required = (name: string): string => {
    const value = clean(env[name]);
    if (!value) throw new Error('Square host requires ' + name);
    return value;
  };
  if (required('SQUARE_ENVIRONMENT') !== 'sandbox') throw new Error('Square host release candidate is sandbox-only');
  const base = new URL(required('BETTER_AUTH_URL'));
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.pathname !== '/') {
    throw new Error('Square host requires an HTTPS Better Auth origin');
  }
  const databaseURL = required('SQUARE_DATABASE_URL');
  const databaseRole = required('SQUARE_DATABASE_ROLE');
  const db = new URL(databaseURL);
  if (!['postgres:', 'postgresql:'].includes(db.protocol) || !/^[a-z][a-z0-9_]{0,62}$/.test(databaseRole) ||
    decodeURIComponent(db.username) !== databaseRole || db.searchParams.has('options')) {
    throw new Error('Square requires its restricted database role and a PostgreSQL URL without options');
  }
  const redirectUri = required('SQUARE_REDIRECT_URI');
  const webhookURL = required('SQUARE_WEBHOOK_NOTIFICATION_URL');
  if (redirectUri !== new URL(SQUARE_AUTH_PATH + '/callback', base).href ||
    webhookURL !== new URL(SQUARE_WEBHOOK_PATH, base).href) {
    throw new Error('Square callback and webhook must match the fixed Better Auth host routes');
  }
  const oauth: SquareOAuthConfig = {
    environment: 'sandbox', clientId: required('SQUARE_APPLICATION_ID'),
    clientSecret: required('SQUARE_APPLICATION_SECRET'), redirectUri,
    allowedScopes: [...new Set(['MERCHANT_PROFILE_READ', ...(clean(env.SQUARE_ALLOWED_SCOPES)?.split(',').map((s) => s.trim()).filter(Boolean) ?? [])])],
  };
  validateSquareConfig(oauth);
  if ((oauth.allowedScopes?.length ?? 0) > 50) throw new Error('Too many Square scopes');
  let keys: Record<string, Uint8Array>;
  try {
    const encoded = z.record(z.string(), z.string().regex(/^[A-Za-z0-9+/]{43}=$/)).parse(JSON.parse(required('SQUARE_TOKEN_KEYS')));
    keys = Object.fromEntries(Object.entries(encoded).map(([id, key]) => [id, Buffer.from(key, 'base64')]));
  } catch {
    throw new Error('Square token keys must be a JSON map of 32-byte base64 keys');
  }
  const keyring = { activeKeyId: required('SQUARE_TOKEN_ACTIVE_KEY_ID'), keys };
  createSquareTokenCipher(keyring);
  const webhookKey = required('SQUARE_WEBHOOK_SIGNATURE_KEY');
  const refreshSecret = required('SQUARE_REFRESH_SECRET');
  if (refreshSecret.length < 32 || new Set([refreshSecret, webhookKey, oauth.clientSecret]).size !== 3) {
    throw new Error('Square requires distinct OAuth, webhook and scheduler secrets');
  }
  const serviceSecret = clean(env.SQUARE_SERVICE_SECRET);
  if (serviceSecret !== undefined &&
    (serviceSecret.length < 32 || new Set([serviceSecret, refreshSecret, webhookKey, oauth.clientSecret]).size !== 4)) {
    throw new Error('SQUARE_SERVICE_SECRET must be at least 32 characters and differ from the other Square secrets');
  }
  return { oauth, databaseURL, databaseRole, keyring, returnURL: new URL(SQUARE_SETTINGS_PATH, base).href, webhookURL, webhookKey, refreshSecret, serviceSecret };
}
