import type { SquareLocation, SquareMerchantProfile, SquarePublicStatus } from '@acme/payload/square/server';

export type Organization = { id: string; name: string; role: 'owner' | 'admin' };
export type SquareOrganizations = { organizations: Organization[]; allowedScopes: string[] };
export const basicSquareScope = 'MERCHANT_PROFILE_READ';
export function hasSquareGrant(status: SquarePublicStatus): boolean {
  // Older server versions lack grantActive; use conservative status fallback.
  return status.grantActive ?? !['not_connected', 'disconnected', 'revoked'].includes(status.status);
}
export function initialSquareScopes(status: SquarePublicStatus): string[] {
  return [...new Set([basicSquareScope, ...(hasSquareGrant(status) ? status.scopes : [])])];
}
export function isSquareScopeLocked(status: SquarePublicStatus | undefined, scope: string): boolean {
  return scope === basicSquareScope || (!!status && hasSquareGrant(status) && status.scopes.includes(scope));
}
export type SquareSnapshot = { status: SquarePublicStatus; merchant?: SquareMerchantProfile; locations?: SquareLocation[]; detailsUnavailable?: boolean };
export class SquareSettingsError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(status === 401 ? 'Sign in to manage your Square connection.' : status === 403 ? 'You do not have permission to manage this business.' : status === 404 ? 'Square is not enabled on this host.' : 'Square could not complete the request. Try again.');
    this.status = status;
  }
}

async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/payload-api/auth/square/' + path, {
    credentials: 'same-origin', cache: 'no-store',
    ...(signal ? { signal } : {}),
    ...(body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new SquareSettingsError(response.status);
  return await response.json() as T;
}
export const getOrganizations = (signal?: AbortSignal) => request<SquareOrganizations>('organizations', undefined, signal);
export async function getSnapshot(organizationId: string, signal?: AbortSignal): Promise<SquareSnapshot> {
  const query = '?' + new URLSearchParams({ organizationId });
  const status = await request<SquarePublicStatus>('status' + query, undefined, signal);
  if (status.status !== 'valid') return { status };
  try {
    const [merchant, locations] = await Promise.all([
      request<SquareMerchantProfile>('merchant' + query, undefined, signal),
      request<SquareLocation[]>('locations' + query, undefined, signal),
    ]);
    return { status, merchant, locations };
  } catch (error) {
    if (signal?.aborted || (error instanceof SquareSettingsError && [401, 403].includes(error.status))) throw error;
    return { status, detailsUnavailable: true };
  }
}
/** Do not navigate to arbitrary URLs supplied by a compromised response. */
export function squareAuthorizationDestination(value: string): string {
  const url = new URL(value);
  if (url.origin !== 'https://connect.squareupsandbox.com' || url.pathname !== '/oauth2/authorize' || url.username || url.password || url.hash) {
    throw new Error('Invalid Square Sandbox authorization destination.');
  }
  return url.href;
}
export async function startConnection(organizationId: string, scopes: string[]) {
  const result = await request<{ authorizationURL: string }>('connect', { organizationId, scopes });
  return squareAuthorizationDestination(result.authorizationURL);
}
export const changeConnection = (action: 'refresh' | 'disconnect', organizationId: string) => request<SquarePublicStatus | { connected: false }>(action, { organizationId });
