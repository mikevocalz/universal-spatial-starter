// Server environment for Payload: database, secrets and Bunny media
// (docs/adr/0011-neon-and-bunny-media.md). Values come from .env.local or the
// host; .env.example lists the names. Nothing here logs or returns a secret.

import { randomBytes } from 'node:crypto';

/** A process environment, or a stand-in for one in tests. */
export type Env = Readonly<Record<string, string | undefined>>;

/** The trimmed value, or `undefined` when it is unset or blank. */
export function clean(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === '' ? undefined : value.trim();
}

/** Read only the server database URL, without requiring app or media configuration. */
export function readDatabaseUrl(env: Env): string | undefined {
  return clean(env.DATABASE_URL);
}

/** Bunny Storage and CDN settings, all four or none. */
export interface BunnyEnv {
  storageZone: string;
  storagePassword: string;
  /** Region code or storage hostname; empty means Falkenstein, Bunny's main region. */
  storageRegion: string | undefined;
  cdnUrl: string;
}

/** Bunny settings when zone, password and CDN URL are all set, otherwise `undefined`. */
export function readBunnyEnv(env: Env): BunnyEnv | undefined {
  const storageZone = clean(env.BUNNY_STORAGE_ZONE);
  const storagePassword = clean(env.BUNNY_STORAGE_PASSWORD);
  const cdnUrl = clean(env.BUNNY_CDN_URL);
  if (storageZone === undefined || storagePassword === undefined || cdnUrl === undefined) return undefined;
  return { storageZone, storagePassword, storageRegion: clean(env.BUNNY_STORAGE_REGION), cdnUrl };
}

/** The storefront's cache revalidation route and the secret it checks. */
export interface RevalidateEnv {
  url: string;
  secret: string;
}

/**
 * Both values when `STOREFRONT_REVALIDATE_URL` and `REVALIDATE_SECRET` are
 * set, otherwise `undefined` (nothing is revalidated). Throws on a URL that is
 * not http(s), or not https in production, since the secret travels with it.
 */
export function readRevalidateEnv(env: Env): RevalidateEnv | undefined {
  const raw = clean(env.STOREFRONT_REVALIDATE_URL);
  const secret = clean(env.REVALIDATE_SECRET);
  if (raw === undefined || secret === undefined) return undefined;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('STOREFRONT_REVALIDATE_URL must be an absolute http(s) URL.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('STOREFRONT_REVALIDATE_URL must be an absolute http(s) URL.');
  if (env.NODE_ENV === 'production' && url.protocol !== 'https:') throw new Error('STOREFRONT_REVALIDATE_URL must use https in production.');
  return { url: url.toString(), secret };
}

/**
 * Public-prefix names a bundler inlines into client code. A database URL or a
 * server secret under one of these would ship to every browser and phone.
 */
const PUBLIC_PREFIXES = ['NEXT_PUBLIC_', 'EXPO_PUBLIC_'] as const;

/** Server-only names that must never appear under a public prefix. */
const SERVER_ONLY = [
  'DATABASE_URL',
  'PAYLOAD_SECRET',
  'BETTER_AUTH_SECRET',
  'BUNNY_STORAGE_PASSWORD',
  'RESEND_API_KEY',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOKS_SIGNING_SECRET',
  'SQUARE_APPLICATION_SECRET',
  'SQUARE_WEBHOOK_SIGNATURE_KEY',
  'SQUARE_TOKEN_KEYS',
  'SQUARE_REFRESH_SECRET',
  'SQUARE_DATABASE_URL',
  'SQUARE_HOST_MIGRATION_DATABASE_URL',
  'REVENUECAT_SECRET_API_KEY',
  'REVENUECAT_WEBHOOK_AUTH_HEADER',
  'REVALIDATE_SECRET',
  // W8: the Medusa admin key behind quotes, Fishjam's management token, Expo's push token.
  'MEDUSA_ADMIN_API_KEY',
  'FISHJAM_MANAGEMENT_TOKEN',
  'EXPO_ACCESS_TOKEN',
  'ATELIER_GEMINI_API_KEY',
  'ATELIER_AVATAR_WORKER_SECRET',
] as const;

/** Name parts that mark a value as a secret whatever service it belongs to. */
// TOKEN is included (Fishjam's management token, Expo's access token). API_KEY
// is not: RevenueCat's and ReactVision's public SDK keys are EXPO_PUBLIC_ by design.
const SECRET_NAME = /SECRET|PASSWORD|PRIVATE_KEY|DATABASE|POSTGRES|TOKEN/;

/**
 * Environment names that expose a server-only value to client code: any
 * `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*` name containing a server-only name, or
 * any public name whose value is a Postgres connection string.
 */
export function publicLeaks(env: Env): string[] {
  const leaks: string[] = [];
  for (const [name, value] of Object.entries(env)) {
    if (!PUBLIC_PREFIXES.some((prefix) => name.startsWith(prefix))) continue;
    // The native Mapbox SDK accepts only a public pk.* token. A secret sk.*
    // or an unrelated value under this name must still fail the leak check.
    if (name === 'EXPO_PUBLIC_MAPBOX_TOKEN' && typeof value === 'string' && /^pk\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value)) continue;
    const bare = name.replace(/^(NEXT|EXPO)_PUBLIC_/, '');
    if (SERVER_ONLY.some((secret) => bare.includes(secret)) || SECRET_NAME.test(bare)) leaks.push(name);
    else if (typeof value === 'string' && /^postgres(ql)?:\/\//i.test(value.trim())) leaks.push(name);
  }
  return leaks.sort();
}

/**
 * The Payload secret when none is set outside production. Development and
 * tests get a fixed value, so tokens survive a dev-server restart. Anything
 * else (NODE_ENV unset on a deployed preview, a CI job) gets a random value
 * per process, so nothing is ever signed with a key that is in the repo.
 */
function fallbackSecret(nodeEnv: string | undefined): string {
  if (nodeEnv === 'development' || nodeEnv === 'test') return 'atelier-development-only-payload-secret';
  return randomBytes(32).toString('base64url');
}

/** What the Payload config reads from the environment. */
export interface ServerEnv {
  isProduction: boolean;
  /** The one server-only connection string: local Postgres in development, Neon everywhere else. */
  databaseUrl: string | undefined;
  payloadSecret: string;
  /** Schema push is development-only and opt-in; production runs migrations. */
  push: boolean;
  readOnlyPreviewMedia: boolean;
  bunny: BunnyEnv | undefined;
  revalidate: RevalidateEnv | undefined;
}

/**
 * Reads the server environment and refuses a production start that would
 * lose data or leak a secret: no Bunny (uploads would keep metadata with no
 * bytes), no `DATABASE_URL`, no `PAYLOAD_SECRET`, `PAYLOAD_PUSH=true`, or a
 * server-only value under a public prefix. The public-prefix check runs in
 * every environment.
 */
export function readServerEnv(env: Env): ServerEnv {
  const leaks = publicLeaks(env);
  if (leaks.length > 0) {
    throw new Error(`Server-only values are exposed under a public prefix: ${leaks.join(', ')}. Rename them without NEXT_PUBLIC_ or EXPO_PUBLIC_.`);
  }
  const isProduction = env.NODE_ENV === 'production';
  const databaseUrl = readDatabaseUrl(env);
  const payloadSecret = clean(env.PAYLOAD_SECRET);
  const push = env.PAYLOAD_PUSH === 'true';
  const bunny = readBunnyEnv(env);
  const readOnlyPreviewMedia = env.VERCEL_ENV === 'preview'
    && env.ATELIER_PREVIEW_READ_ONLY_MEDIA === '1'
    && !['BUNNY_STORAGE_ZONE', 'BUNNY_STORAGE_PASSWORD', 'BUNNY_CDN_URL'].some(key => clean(env[key]));
  // Read here so a malformed URL stops the start instead of failing every save.
  const revalidate = readRevalidateEnv(env);

  if (isProduction) {
    const missing: string[] = [];
    if (databaseUrl === undefined) missing.push('DATABASE_URL');
    if (payloadSecret === undefined) missing.push('PAYLOAD_SECRET');
    if (bunny === undefined && !readOnlyPreviewMedia) missing.push('BUNNY_STORAGE_ZONE, BUNNY_STORAGE_PASSWORD and BUNNY_CDN_URL');
    if (missing.length > 0) throw new Error(`Payload refuses to start in production without ${missing.join('; ')}.`);
    if (push) throw new Error('PAYLOAD_PUSH=true is development-only. Production schema changes go through migrations.');
  }

  return {
    isProduction,
    databaseUrl,
    readOnlyPreviewMedia,
    payloadSecret: payloadSecret ?? fallbackSecret(env.NODE_ENV),
    push,
    bunny,
    revalidate,
  };
}
