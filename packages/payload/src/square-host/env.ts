import { z } from 'zod';
import { createSquareTokenCipher } from '../auth/square/crypto.ts';
import type { SquareConfigCheck } from '../auth/square/public-types.ts';
import { validateSquareConfig, type SquareOAuthConfig } from '../auth/square/oauth.ts';
import { clean, publicLeaks, type Env } from '../env.ts';

export const SQUARE_AUTH_PATH = '/payload-api/auth/square';
export const SQUARE_WEBHOOK_PATH = '/payload-api/square/webhook';
export const SQUARE_REFRESH_PATH = '/payload-api/square/refresh-due';
export const SQUARE_ACCESS_TOKEN_PATH = '/payload-api/square/access-token';
export const SQUARE_DEVICE_TOKEN_PATH = '/payload-api/square/device-token';
export const SQUARE_SETTINGS_PATH = '/account/square';
export const SQUARE_HEALTH_PATH = '/payload-api/square/health';
export const SQUARE_SCHEMA = 'square_private';
const loopbackHosts = ['localhost', '127.0.0.1', '[::1]'];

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

const liveCatalogScopes = ['MERCHANT_PROFILE_READ', 'ITEMS_READ'];

/** Production authorizes only merchant identity and catalog reads. */
export function readSquareHostEnv(env: Env): SquareHostConfig | undefined {
  if (env.SQUARE_ENABLED !== 'true') return undefined;
  if (publicLeaks(env).length) throw new Error('Server-only Square configuration must not be public');
  const required = (name: string): string => {
    const value = clean(env[name]);
    if (!value) throw new Error('Square host requires ' + name);
    return value;
  };
  const environment = required('SQUARE_ENVIRONMENT');
  if (environment !== 'sandbox' && environment !== 'production') throw new Error('Unknown Square environment');
  if (environment === 'production' && !/^sq0idp-[A-Za-z0-9_-]+$/.test(required('SQUARE_APPLICATION_ID'))) throw new Error('A live Square application ID is required');
  const base = new URL(required('BETTER_AUTH_URL'));
  // Square accepts an http://localhost redirect URL in Sandbox only. This host
  // is Sandbox-only (checked above), so a loopback origin is a local run.
  const loopback = env.SQUARE_ENVIRONMENT === 'sandbox' && base.protocol === 'http:' && loopbackHosts.includes(base.hostname);
  if ((base.protocol !== 'https:' && !loopback) || base.username || base.password || base.search || base.hash || base.pathname !== '/') {
    throw new Error('Square host requires an HTTPS Better Auth origin (or http://localhost in Sandbox)');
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
  // Square cannot deliver webhooks to localhost. A loopback host receives them
  // through an HTTPS tunnel that forwards the fixed webhook path; otherwise the
  // webhook must be on the Better Auth origin.
  const webhook = new URL(webhookURL);
  const webhookAllowed = loopback
    ? webhook.protocol === 'https:' && webhook.pathname === SQUARE_WEBHOOK_PATH && webhook.href === webhook.origin + SQUARE_WEBHOOK_PATH &&
      !webhook.username && !webhook.password && !loopbackHosts.includes(webhook.hostname)
    : webhookURL === new URL(SQUARE_WEBHOOK_PATH, base).href;
  if (redirectUri !== new URL(SQUARE_AUTH_PATH + '/callback', base).href || !webhookAllowed) {
    throw new Error('Square callback and webhook must match the fixed Better Auth host routes');
  }
  const oauth: SquareOAuthConfig = {
    environment, clientId: required('SQUARE_APPLICATION_ID'),
    clientSecret: required('SQUARE_APPLICATION_SECRET'), redirectUri,
    allowedScopes: [...new Set(['MERCHANT_PROFILE_READ', ...(clean(env.SQUARE_ALLOWED_SCOPES)?.split(',').map((s) => s.trim()).filter(Boolean) ?? [])])],
  };
  if (environment === 'production') {
    const requested = oauth.allowedScopes ?? [];
    if (!requested.includes('ITEMS_READ') || requested.some(scope => !liveCatalogScopes.includes(scope))) throw new Error('Live Square catalog access requires ITEMS_READ and MERCHANT_PROFILE_READ');
  }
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

/** Runtime settings reported by the organization health view, by name only. */
export const SQUARE_HOST_SETTINGS = [
  'SQUARE_ENABLED', 'SQUARE_ENVIRONMENT', 'BETTER_AUTH_URL', 'SQUARE_APPLICATION_ID', 'SQUARE_APPLICATION_SECRET',
  'SQUARE_REDIRECT_URI', 'SQUARE_WEBHOOK_SIGNATURE_KEY', 'SQUARE_WEBHOOK_NOTIFICATION_URL', 'SQUARE_TOKEN_KEYS',
  'SQUARE_TOKEN_ACTIVE_KEY_ID', 'SQUARE_DATABASE_URL', 'SQUARE_DATABASE_ROLE', 'SQUARE_ALLOWED_SCOPES',
  'SQUARE_REFRESH_SECRET', 'SQUARE_REFRESH_URL', 'SQUARE_SERVICE_SECRET',
] as const;

const optionalSettings: readonly string[] = ['SQUARE_REFRESH_URL', 'SQUARE_SERVICE_SECRET'];

/** True when every required setting is valid and every optional setting that is set is valid. */
export function squareConfigurationValid(checks: readonly SquareConfigCheck[]): boolean {
  return checks.length > 0 && checks.every((check) => check.valid || (!check.present && optionalSettings.includes(check.name)));
}

/** Check each Square setting on its own and report presence and validity,
 * never the value. readSquareHostEnv stays the authority that enables the host;
 * this report explains which setting would block it. */
export function checkSquareHostEnv(env: Env): SquareConfigCheck[] {
  const value = (name: string) => clean(env[name]);
  const attempt = (check: () => boolean) => { try { return check(); } catch { return false; } };
  let base: URL | undefined;
  try {
    const url = new URL(value('BETTER_AUTH_URL') ?? '');
    const local = value('SQUARE_ENVIRONMENT') === 'sandbox' && url.protocol === 'http:' && loopbackHosts.includes(url.hostname);
    if ((url.protocol === 'https:' || local) && !url.username && !url.password && !url.search && !url.hash && url.pathname === '/') base = url;
  } catch { base = undefined; }
  const loopback = base?.protocol === 'http:';
  let keys: string[] = [];
  try {
    keys = Object.keys(z.record(z.string(), z.string().regex(/^[A-Za-z0-9+/]{43}=$/)).parse(JSON.parse(value('SQUARE_TOKEN_KEYS') ?? '')));
  } catch { keys = []; }
  const secrets = [value('SQUARE_APPLICATION_SECRET'), value('SQUARE_WEBHOOK_SIGNATURE_KEY'), value('SQUARE_REFRESH_SECRET')];
  const distinct = secrets.every(Boolean) && new Set(secrets).size === 3;
  const role = value('SQUARE_DATABASE_ROLE');
  const validators: Record<(typeof SQUARE_HOST_SETTINGS)[number], (text: string) => boolean> = {
    SQUARE_ENABLED: (text) => text === 'true',
    SQUARE_ENVIRONMENT: (text) => text === 'sandbox' || text === 'production',
    BETTER_AUTH_URL: () => base !== undefined,
    SQUARE_APPLICATION_ID: (text) => value('SQUARE_ENVIRONMENT') === 'production' ? /^sq0idp-[A-Za-z0-9_-]+$/.test(text) : text.length > 0,
    SQUARE_APPLICATION_SECRET: () => distinct,
    SQUARE_REDIRECT_URI: (text) => base !== undefined && text === new URL(SQUARE_AUTH_PATH + '/callback', base).href,
    SQUARE_WEBHOOK_SIGNATURE_KEY: () => distinct,
    SQUARE_WEBHOOK_NOTIFICATION_URL: (text) => base !== undefined && attempt(() => {
      const webhook = new URL(text);
      return loopback
        ? webhook.protocol === 'https:' && webhook.href === webhook.origin + SQUARE_WEBHOOK_PATH && !loopbackHosts.includes(webhook.hostname)
        : text === new URL(SQUARE_WEBHOOK_PATH, base).href;
    }),
    SQUARE_TOKEN_KEYS: () => keys.length > 0,
    SQUARE_TOKEN_ACTIVE_KEY_ID: (text) => keys.includes(text),
    SQUARE_DATABASE_URL: (text) => attempt(() => {
      const db = new URL(text);
      return ['postgres:', 'postgresql:'].includes(db.protocol) && !db.searchParams.has('options') && decodeURIComponent(db.username) === role;
    }),
    SQUARE_DATABASE_ROLE: (text) => /^[a-z][a-z0-9_]{0,62}$/.test(text),
    SQUARE_ALLOWED_SCOPES: (text) => {
      const scopes = text.split(',').map((scope) => scope.trim()).filter(Boolean);
      if (value('SQUARE_ENVIRONMENT') === 'production') return scopes.includes('ITEMS_READ') && scopes.every(scope => liveCatalogScopes.includes(scope));
      return scopes.length <= 50 && scopes.every((scope) => /^[A-Z][A-Z0-9_]{1,79}$/.test(scope));
    },
    SQUARE_REFRESH_SECRET: (text) => text.length >= 32 && distinct,
    // Optional: enables the server-to-server access-token route when set.
    SQUARE_SERVICE_SECRET: (text) => text.length >= 32 && distinct && !secrets.includes(text),
    // Read by the Medusa scheduled job, which requires HTTPS and the fixed path.
    SQUARE_REFRESH_URL: (text) => attempt(() => {
      const url = new URL(text);
      return url.protocol === 'https:' && url.pathname === SQUARE_REFRESH_PATH && !url.search && !url.hash && !url.username && !url.password;
    }),
  };
  return SQUARE_HOST_SETTINGS.map((name) => {
    const text = value(name);
    return { name, present: text !== undefined, valid: text !== undefined && attempt(() => validators[name](text)) };
  });
}
