'use client';
import { BAG_MERGE_PATH, createAuth, type Auth } from '@acme/auth';
import type { MergeTransport } from './guest-bag-merge';

let cached: Auth | undefined;

/**
 * The origin that serves `/payload-api/auth`. On web that is the page's own
 * origin: Next mounts Payload in the same app, so the session cookie is
 * first-party. During the server render there is no window; nothing calls
 * auth then, and the fallback keeps the module importable.
 */
export function authOrigin(): string {
  if (typeof window !== 'undefined') return window.location.origin;
  return process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
}

/** The shared auth client, built once per page. Passkeys use the browser's WebAuthn. */
export function auth(): Auth {
  cached ??= createAuth({ baseURL: authOrigin() });
  return cached;
}

/** WebAuthn is present in every evergreen browser; the check covers old ones and the server render. */
export function isPasskeySupported(): boolean {
  return typeof globalThis.PublicKeyCredential !== 'undefined';
}

/** The guest bag merge goes to the same origin; the browser sends the session cookie. */
export function bagMergeTransport(): MergeTransport {
  return { url: `${authOrigin()}${BAG_MERGE_PATH}`, fetch: (url, init) => fetch(url, init), credentials: 'include' };
}

/** What `fetchServerEntitlement` needs to reach GET /payload-api/entitlements/me as the signed-in person. */
export interface EntitlementsTransport {
  readonly baseUrl: string;
  readonly credentials: RequestCredentials;
  readonly headers?: () => Promise<Record<string, string>>;
}

/** Same origin; the browser sends the first-party session cookie. */
export function entitlementsTransport(): EntitlementsTransport {
  return { baseUrl: authOrigin(), credentials: 'include' };
}

/** Payload's REST API from web (the Inbox, W8): same origin, the browser sends the session cookie. */
export function payloadTransport(): EntitlementsTransport {
  return { baseUrl: authOrigin(), credentials: 'include' };
}
