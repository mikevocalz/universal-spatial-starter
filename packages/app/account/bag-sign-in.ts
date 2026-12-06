'use client';
import { atelierDemo } from '../storefront/demo-mode';
import { useEffect } from 'react';
import { bagStore, hydrateBag, setCommerceSignedIn } from '../storefront/bag';
import { checkoutStore } from '../storefront/checkout';
import { resetWishlist } from '../storefront/wishlist';
import { auth } from './auth-client';
import { bagSessionAction } from './bag-session.ts';
import { identityFromSession } from './session-identity.ts';

/** The session the last run was for, so a reply that lands after sign-out or a switch of person is dropped. */
let current: string | null | undefined;
/** Whether this app run has signed a person in to Medusa, so a guest start never loads the session code. */
let commerceSignedIn = false;

/**
 * Mount once, in the shell. On sign-in the guest bag moves into the
 * account's Medusa cart through M2's `/store/identity/cart`; on sign-out, or
 * when another person signs in, the device lets go of the previous account's
 * cart, its checkout state and its wishlist. A session read that failed is
 * never taken for a sign-out.
 */
export function useBagSignIn(): void {
  const userId = identityFromSession(auth().useSession());

  useEffect(() => {
    if (userId === undefined) return;
    const previous = current;
    current = userId;
    if (previous !== undefined && previous !== userId) {
      checkoutStore.getState().reset();
      resetWishlist();
    }
    if (atelierDemo) {
      if (previous != null && previous !== userId) bagStore.getState().forget();
      return;
    }
    void hydrateBag().then(async () => {
      if (current !== userId) return;
      const action = bagSessionAction(userId, bagStore.getState());
      if (userId === null) {
        setCommerceSignedIn(false);
        if (commerceSignedIn) (await import('../storefront/commerce-session')).commerceSession().signOut();
        commerceSignedIn = false;
        if (action.kind === 'forget') {
          bagStore.getState().forget();
          checkoutStore.getState().reset();
        }
        return;
      }
      if (action.kind !== 'merge') return;
      if (action.forgetFirst) bagStore.getState().forget();
      setCommerceSignedIn(true);
      commerceSignedIn = true;
      const result = await (await import('../storefront/commerce-session')).commerceSession().signIn(action.guestCartId);
      if (current !== userId) return;
      if (!result.ok) {
        // A guest bag stays on the device and is handed over on the next start.
        console.warn(`[bag] could not open the account bag: ${result.reason}`);
        return;
      }
      bagStore.getState().adopt(result.data.cart as Parameters<ReturnType<typeof bagStore.getState>['adopt']>[0], result.data.customerId);
      await bagStore.getState().load();
    });
  }, [userId]);
}
