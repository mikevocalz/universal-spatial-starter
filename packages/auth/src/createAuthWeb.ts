import { passkeyClient } from '@better-auth/passkey/client';
import { createAuthCore, type CreateAuthOptions } from './createAuth.ts';

/** Browser path only: register Better Auth's WebAuthn client. */
export function createAuth(options: CreateAuthOptions) {
  return createAuthCore(options, passkeyClient());
}
