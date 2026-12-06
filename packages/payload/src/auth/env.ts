// Auth configuration read from the environment. There are no SMS, Amazon,
// device or allowlist settings: ATELIER does not offer those sign-in paths.
// Nothing here logs or returns a secret value.
import { clean, type Env } from '../env.ts';

function list(raw: string | undefined): string[] {
  const value = clean(raw);
  if (value === undefined) return [];
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
}

/** Vercel supplies these hostnames from project settings, independently of the request. */
function storefrontOrigins(env: Env): string[] {
  const configured = list(env.BETTER_AUTH_TRUSTED_ORIGINS);
  const hosts = env.VERCEL_ENV === 'production'
    ? [env.VERCEL_PROJECT_PRODUCTION_URL]
    : env.VERCEL_ENV === 'preview' ? [env.VERCEL_URL, env.VERCEL_BRANCH_URL] : [];
  for (const host of hosts) {
    if (host && /^[a-z0-9]+(?:[a-z0-9.-]*[a-z0-9])?$/i.test(host)) configured.push(`https://${host}`);
  }
  return [...new Set(configured)];
}

/** An OAuth client id and secret pair. */
export interface OAuthClient {
  clientId: string;
  clientSecret: string;
}

/** Google, with the native client ids whose ID tokens the server also accepts. */
export interface GoogleClient extends OAuthClient {
  nativeClientIds: string[];
}

/** Apple, with the app's bundle id as an extra ID-token audience. */
export interface AppleClient extends OAuthClient {
  appBundleIdentifier: string | undefined;
}

/** The auth settings `options.ts` reads. */
export interface AuthEnv {
  isProduction: boolean;
  /** Public origin of the host that serves `/payload-api/auth` (cookies and links are issued here). */
  baseURL: string;
  /** Public origin of the storefront, if it is not the same host. */
  siteURL: string | undefined;
  /** Public origin of apps/admin-vite, which serves the admin and the same API for it. */
  adminURL: string | undefined;
  secret: string | undefined;
  /** Extra trusted origins (preview hosts, Expo dev URLs). The baseURL origin is always trusted. */
  trustedOrigins: string[];
  /** The Origin the native app sends; must match the app scheme. */
  nativeAppOrigin: string;
  resendApiKey: string | undefined;
  /** Sender on a Resend-verified domain, e.g. `ATELIER <hello@example.com>`. */
  emailFrom: string | undefined;
  /** Off until Resend sends from a verified domain in this environment. */
  requireEmailVerification: boolean;
  google: GoogleClient | undefined;
  apple: AppleClient | undefined;
}

function oauthClient(rawId: string | undefined, rawSecret: string | undefined): OAuthClient | undefined {
  const clientId = clean(rawId);
  const clientSecret = clean(rawSecret);
  if (clientId === undefined || clientSecret === undefined) return undefined;
  return { clientId, clientSecret };
}

function readBaseURL(env: Env, isProduction: boolean): string {
  const raw = clean(env.BETTER_AUTH_URL);
  if (raw === undefined) {
    if (isProduction) throw new Error('BETTER_AUTH_URL is required in production: it is the origin cookies, passkeys and JWTs are issued for.');
    // Development serves Payload from apps/web on Next's default port.
    return 'http://localhost:3000';
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('BETTER_AUTH_URL is not a valid URL.');
  }
  if (isProduction && url.protocol !== 'https:') throw new Error('BETTER_AUTH_URL must use https in production.');
  return url.origin;
}

/**
 * Reads the auth environment. Providers without both id and secret stay off.
 * Production refuses to start without `BETTER_AUTH_URL` (https) and
 * `BETTER_AUTH_SECRET`.
 */
export function readAuthEnv(env: Env): AuthEnv {
  const isProduction = env.NODE_ENV === 'production';
  const secret = clean(env.BETTER_AUTH_SECRET);
  if (isProduction && secret === undefined) throw new Error('BETTER_AUTH_SECRET is required in production.');
  const googleWeb = oauthClient(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET);
  const appleClient = oauthClient(env.APPLE_CLIENT_ID, env.APPLE_CLIENT_SECRET);
  return {
    isProduction,
    baseURL: readBaseURL(env, isProduction),
    siteURL: clean(env.NEXT_PUBLIC_SITE_URL),
    // Development runs the admin on Vite's fixed port (apps/admin-vite/vite.config.ts).
    adminURL: clean(env.ADMIN_URL) ?? (isProduction ? undefined : 'http://localhost:5174'),
    secret,
    trustedOrigins: storefrontOrigins(env),
    nativeAppOrigin: clean(env.AUTH_NATIVE_APP_ORIGIN) ?? 'spatialstarter://',
    resendApiKey: clean(env.RESEND_API_KEY),
    emailFrom: clean(env.AUTH_EMAIL_FROM),
    requireEmailVerification: clean(env.AUTH_REQUIRE_EMAIL_VERIFICATION) === 'true',
    google:
      googleWeb === undefined
        ? undefined
        : {
            ...googleWeb,
            nativeClientIds: [clean(env.GOOGLE_IOS_CLIENT_ID), clean(env.GOOGLE_ANDROID_CLIENT_ID)].filter(
              (id): id is string => id !== undefined,
            ),
          },
    apple: appleClient === undefined ? undefined : { ...appleClient, appBundleIdentifier: clean(env.APPLE_APP_BUNDLE_IDENTIFIER) },
  };
}
