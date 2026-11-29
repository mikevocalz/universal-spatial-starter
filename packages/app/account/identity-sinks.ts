import type { IdentitySink } from './session-identity.ts';

/**
 * One sink per provider that follows the signed-in user. Each takes the
 * provider's own call as an argument, so this file imports no SDK and the
 * Node tests drive every rule; session-effects.ts plugs in the real calls.
 */

/**
 * Sentry: the user is `{ id }` while signed in and cleared on sign-out
 * (docs/observability/sentry.md). The SDKs run with sendDefaultPii off and
 * the scrubber keeps only `user.id`, so no email, name or IP goes out.
 */
export function sentryIdentity(setUser: (userId: string | null) => void): IdentitySink {
  return ({ userId }) => setUser(userId);
}
