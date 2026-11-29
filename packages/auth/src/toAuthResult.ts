import { AuthError } from './AuthError.ts';
import type { AuthResult } from './AuthResult.ts';

/** The error half of every Better Auth client response. */
export interface ClientError {
  code?: string | undefined;
  message?: string | undefined;
  status: number;
  statusText: string;
}

/**
 * Folds a Better Auth `{ data, error }` response into an `AuthResult`.
 * better-fetch reports a request that never reached the server as status 0
 * (or leaves the status unset); that becomes `NETWORK`, so the screen can say
 * "check your connection" instead of blaming the password.
 */
export function toAuthResult(response: { error: ClientError | null }): AuthResult {
  const { error } = response;
  if (error === null) return { ok: true };
  return { ok: false, error: toAuthError(error) };
}

export function toAuthError(error: ClientError): AuthError {
  const status = typeof error.status === 'number' ? error.status : 0;
  if (status === 0) return new AuthError('NETWORK', error.message ?? 'No response from the server', 0);
  return new AuthError(error.code ?? 'UNKNOWN', error.message ?? error.statusText, status);
}

/** For calls that throw instead of resolving (a fetch that rejects, a native sheet). */
export function thrownToAuthResult(thrown: unknown): AuthResult {
  const message = thrown instanceof Error ? thrown.message : String(thrown);
  return { ok: false, error: new AuthError('NETWORK', message, 0) };
}
