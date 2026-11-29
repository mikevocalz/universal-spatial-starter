import { AuthError } from './AuthError.ts';

/**
 * The platform passkey sheet on native (iOS AuthenticationServices, Android
 * Credential Manager). It takes the server's WebAuthn options JSON and
 * returns the credential JSON (base64url fields, as `@simplewebauthn`
 * produces in a browser). The app supplies it; this package never imports a
 * native module.
 *
 * Throw `{ code: 'CANCELLED' }` when the person closes the sheet, so the
 * screen stays quiet instead of showing an error.
 */
export interface PasskeyAuthenticator {
  get(options: Record<string, unknown>): Promise<Record<string, unknown>>;
  create(options: Record<string, unknown>): Promise<Record<string, unknown>>;
}

/** One passkey on the account, as the account screen lists it. */
export interface PasskeySummary {
  readonly id: string;
  readonly name: string | undefined;
  readonly createdAt: string | undefined;
}

/** Maps whatever the sheet threw to an `AuthError`. */
export function authenticatorFailure(thrown: unknown): AuthError {
  const code = typeof thrown === 'object' && thrown !== null ? (thrown as { code?: unknown }).code : undefined;
  const message = thrown instanceof Error ? thrown.message : typeof code === 'string' ? code : 'Passkey sheet failed';
  if (code === 'CANCELLED') return new AuthError('CANCELLED', message, 0);
  return new AuthError(typeof code === 'string' && code !== '' ? code : 'PASSKEY_FAILED', message, 0);
}

/** Rows from `/passkey/list-user-passkeys`; anything without an id is dropped. */
export function toPasskeySummaries(data: unknown): PasskeySummary[] {
  if (!Array.isArray(data)) return [];
  const out: PasskeySummary[] = [];
  for (const row of data) {
    if (typeof row !== 'object' || row === null) continue;
    const { id, name, createdAt } = row as Record<string, unknown>;
    if (typeof id !== 'string' && typeof id !== 'number') continue;
    out.push({
      id: String(id),
      name: typeof name === 'string' && name !== '' ? name : undefined,
      createdAt: createdAt instanceof Date ? createdAt.toISOString() : typeof createdAt === 'string' ? createdAt : undefined,
    });
  }
  return out;
}
