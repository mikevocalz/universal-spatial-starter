/**
 * The one place provider SDKs learn who is signed in. Better Auth's session
 * (packages/app/account/auth-client) is read once, in the shell's session
 * effects, and each confirmed change goes to every sink in
 * `identity-sinks.ts`: Sentry's user, PostHog's identify and reset,
 * RevenueCat's logIn and logOut. Sinks get the opaque Better Auth user id
 * and nothing else: no email, name or IP.
 *
 * This module has no React and no platform code, so
 * `session-identity.test.ts` drives it directly.
 */

/** A confirmed identity change. */
export interface IdentityChange {
  /** The Better Auth user id now signed in, or null once signed out. */
  readonly userId: string | null;
  /**
   * Who was signed in before. `undefined` on the first confirmed read after
   * app start: `null` then means "never signed in on this run", which is not
   * a sign-out, so a sink that resets on sign-out leaves it alone.
   */
  readonly previous: string | null | undefined;
}

export type IdentitySink = (change: IdentityChange) => void;

/** The part of `auth().useSession()` this reads. */
export interface SessionSnapshot {
  readonly user: { readonly id: string } | null;
  readonly isPending: boolean;
  readonly error: unknown;
}

/**
 * The confirmed user id, or `undefined` while the session is unknown: still
 * loading, or a read that failed. A failed read is never taken for a
 * sign-out (the same rule as the guest bag merge).
 */
export function identityFromSession(session: SessionSnapshot): string | null | undefined {
  if (session.isPending) return undefined;
  if (session.user !== null) return session.user.id;
  return session.error === null || session.error === undefined ? null : undefined;
}

export interface IdentityRelay {
  /** Feed every session read; only a confirmed change reaches the sinks. */
  publish(userId: string | null | undefined): void;
  /** The last confirmed id; `undefined` before the first confirmed read. */
  current(): string | null | undefined;
}

/**
 * Sends each confirmed change to every sink once, in order. A sink that
 * throws is reported and skipped, so one provider cannot keep the others
 * from hearing about a sign-out.
 */
export function createIdentityRelay(sinks: readonly IdentitySink[], warn: (message: string) => void = console.warn): IdentityRelay {
  let current: string | null | undefined;
  return {
    publish(next) {
      if (next === undefined || next === current) return;
      const change: IdentityChange = { userId: next, previous: current };
      current = next;
      for (const sink of sinks) {
        try {
          sink(change);
        } catch (error) {
          warn(`[identity] a sink failed on ${next === null ? 'sign-out' : 'sign-in'}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    },
    current: () => current,
  };
}
