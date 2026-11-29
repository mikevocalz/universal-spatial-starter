/**
 * Payload's API route. Better Auth and the bag endpoints hang off it
 * (spec §W4, NYC-MON ADR 0001). Must match `routes.api` in W4a's
 * `packages/payload/src/payload.config.ts`.
 */
export const PAYLOAD_API_PATH = '/payload-api';

/**
 * Where Better Auth is mounted: Payload's API route plus the plugin's auth
 * base path. Must match the server's `basePath`.
 */
export const AUTH_BASE_PATH = `${PAYLOAD_API_PATH}/auth`;

/**
 * The guest bag merge endpoint W4a serves (docs/evidence/W4/CONTRACT.md,
 * "Guest bag merge"). packages/app/account/guest-bag-merge.ts is written to
 * its request and reply shapes.
 */
export const BAG_MERGE_PATH = `${PAYLOAD_API_PATH}/bags/merge`;

/**
 * The native app's URL scheme (`scheme` in apps/mobile/app.config.ts). Native
 * calls send `Origin: spatialstarter://` (CONTRACT.md, "Host and mount");
 * the server trusts it through `AUTH_NATIVE_APP_ORIGIN`.
 */
export const APP_SCHEME = 'spatialstarter';

/** The origin the native app presents. */
export const APP_ORIGIN = `${APP_SCHEME}://`;

/**
 * The SecureStore key for the native session token (CONTRACT.md,
 * "Sessions": the `bearer` plugin's `set-auth-token`). SecureStore keys allow
 * only letters, digits, `.`, `-` and `_`.
 */
export const NATIVE_TOKEN_KEY = 'atelier.session_token';

/**
 * Screen paths inside the app that auth links return to. Email links carry
 * absolute URLs built from these (see `appURL`).
 */
export const AUTH_SCREENS = {
  account: '/account',
  signIn: '/account/sign-in',
  signUp: '/account/sign-up',
  verifyEmail: '/account/verify-email',
  forgotPassword: '/account/forgot-password',
  resetPassword: '/account/reset-password',
} as const;

/**
 * An absolute URL for a screen path on the web origin. Better Auth wants
 * absolute callback URLs when the client and server can sit on different
 * hosts (email-and-password best practices), and a verification or reset
 * link opened on a laptop lands on the website.
 */
export function appURL(origin: string, path: string, query?: Readonly<Record<string, string>>): string {
  const url = new URL(path, origin.endsWith('/') ? origin : `${origin}/`);
  for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value);
  return url.toString();
}
