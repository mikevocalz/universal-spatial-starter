import { ENTITLEMENTS_ME_PATH, parseEntitlementCheck, type EntitlementCheck } from './contract.ts';

export type ServerEntitlementResult =
  | { readonly kind: 'ok'; readonly check: EntitlementCheck }
  /** 401: no session. The UI shows the signed-out state, not an error. */
  | { readonly kind: 'signed_out' }
  /**
   * 404: the endpoint is not deployed on this backend yet. Not an error to
   * report: the store keeps the feature shut and "verifying", and warns once
   * in development.
   */
  | { readonly kind: 'unavailable'; readonly status: 404 }
  | { readonly kind: 'error'; readonly status: number | null; readonly reason: 'http' | 'network' | 'malformed' };

export interface FetchServerEntitlementOptions {
  /**
   * Origin of the backend, e.g. `https://atelier.example`. Omit on the web to
   * call the same origin. Native builds must pass it.
   */
  readonly baseUrl?: string;
  /**
   * Auth headers for native (`Authorization: Bearer <session>`), supplied by
   * the auth client. The web sends its session cookie instead. The values are
   * never logged or stored here.
   */
  readonly headers?: () => Promise<Record<string, string>> | Record<string, string>;
  /**
   * `include` (the default) sends the web session cookie. Native passes
   * `omit`: the bearer header is its only credential, as for every other
   * call the auth client makes.
   */
  readonly credentials?: RequestCredentials;
  readonly fetch?: typeof fetch;
  readonly signal?: AbortSignal;
}

/**
 * Asks the backend what the signed-in account is entitled to. This is the
 * answer the app trusts; the RevenueCat SDK's CustomerInfo is only shown
 * while this loads (docs/adr/0014).
 */
export async function fetchServerEntitlement(options: FetchServerEntitlementOptions = {}): Promise<ServerEntitlementResult> {
  const doFetch = options.fetch ?? globalThis.fetch;
  const url = `${(options.baseUrl ?? '').replace(/\/+$/, '')}${ENTITLEMENTS_ME_PATH}`;
  let response: Response;
  try {
    const extra = (await options.headers?.()) ?? {};
    response = await doFetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json', ...extra },
      credentials: options.credentials ?? 'include',
      cache: 'no-store',
      signal: options.signal,
    });
  } catch {
    return { kind: 'error', status: null, reason: 'network' };
  }
  if (response.status === 401) return { kind: 'signed_out' };
  if (response.status === 404) return { kind: 'unavailable', status: 404 };
  if (!response.ok) return { kind: 'error', status: response.status, reason: 'http' };
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { kind: 'error', status: response.status, reason: 'malformed' };
  }
  const check = parseEntitlementCheck(body);
  return check ? { kind: 'ok', check } : { kind: 'error', status: response.status, reason: 'malformed' };
}
