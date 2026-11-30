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

/** The two PostHog calls the sink makes; `analytics` from @acme/analytics/client in the app. */
export interface PostHogIdentityTarget {
  identify(userId: string): void;
  reset(): void;
  /** Reset only if this device is still identified from an earlier run. */
  resetIfIdentified(): void;
}

/**
 * PostHog: `identify(<Better Auth user id>)` on sign-in, which merges the
 * anonymous activity on this device into the person; `reset()` on sign-out,
 * which starts a new anonymous id. Switching straight from one account to
 * another resets first, so the second account never inherits the first one's
 * device history. A first read of "signed out" after app start resets only
 * when PostHog is still identified from an earlier run (the session expired
 * while the app was closed); an anonymous device keeps its anonymous history.
 * A first read of a different account than last time is handled the same
 * way inside the facade, which resets before it identifies. Consent is
 * enforced in the analytics facade: without it these calls are held in
 * memory and nothing reaches the SDK (packages/analytics/src/core/facade.ts).
 */
export function posthogIdentity(target: PostHogIdentityTarget): IdentitySink {
  return ({ userId, previous }) => {
    if (typeof previous === 'string') target.reset();
    else if (previous === undefined && userId === null) target.resetIfIdentified();
    if (userId !== null) target.identify(userId);
  };
}

/**
 * RevenueCat: the Better Auth user id becomes the App User ID, so a
 * purchase follows the account across devices and the server's webhook can
 * match it (docs/adr/0014). The id goes to the billing identity holder; the
 * entitlements store turns each change into `logIn(id)` or `logOut()` once
 * billing has started. A switch from one account to another is a single
 * `logIn` of the new id, which RevenueCat treats as a switch.
 */
export function revenueCatIdentity(setAppUserId: (userId: string | null) => void): IdentitySink {
  return ({ userId }) => setAppUserId(userId);
}
