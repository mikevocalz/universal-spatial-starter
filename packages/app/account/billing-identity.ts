/**
 * Who RevenueCat should follow. The identity relay (session-effects.ts)
 * writes the confirmed Better Auth user id here; MembershipProvider reads it
 * and hands it to the entitlements store, which calls RevenueCat `logIn(id)`
 * on sign-in and `logOut()` on sign-out once billing has started
 * (packages/entitlements/src/store.ts, `setAppUserId`). Billing starts
 * lazily, so the relay cannot call the SDK itself: this holder keeps the id
 * until the store exists.
 *
 * No React and no SDK here, so `session-identity.test.ts` drives it.
 */
export interface BillingIdentity {
  /**
   * The signed-in user id; null once a read confirmed nobody is signed in;
   * undefined until the first confirmed read. The store resets a RevenueCat
   * identity left from an earlier run only on null, never on undefined.
   */
  get(): string | null | undefined;
  set(userId: string | null): void;
  subscribe(listener: () => void): () => void;
}

export function createBillingIdentity(): BillingIdentity {
  let current: string | null | undefined = undefined;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(next) {
      if (next === current) return;
      current = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The app's one holder, shared by the session effects and MembershipProvider. */
export const billingIdentity: BillingIdentity = createBillingIdentity();
