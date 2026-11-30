/// <reference types="jest" />
// The session the mocked account/auth-client hands every screen. The real
// client reads it from Better Auth over the network (packages/auth
// createAuth.ts `useSession`), which these tests do not run; a test sets the
// session it needs with `setSession` before rendering.
import type { auth as realAuth } from '../../account/auth-client';

type Session = ReturnType<ReturnType<typeof realAuth>['useSession']>;

const SIGNED_OUT: Session = { user: null, isPending: false, error: null, refetch: () => undefined };
let current: Session = SIGNED_OUT;

export const SIGNED_IN_USER = { id: 'user_ada', email: 'ada@example.com', name: 'Ada Lovelace', emailVerified: true } as const;

export function setSession(next: Partial<Session>): void {
  current = { ...SIGNED_OUT, ...next };
}

export function resetSession(): void {
  current = SIGNED_OUT;
}

/** The module jest.mock('../../account/auth-client') answers with. */
export const authClientMock = {
  auth: () => ({
    useSession: () => current,
    sessionHeaders: async () => ({}),
  }),
  authOrigin: () => 'http://localhost:3000',
  isPasskeySupported: () => false,
};
