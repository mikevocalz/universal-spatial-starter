'use client';
import { useEffect } from 'react';
import { bagStore, hydrateBag, setCommerceSignedIn } from '../storefront/bag';
import { auth } from './auth-client';
import { bagSessionAction } from './bag-session.ts';
import { identityFromSession } from './session-identity.ts';

/** The session the last merge ran for, so a reply that lands after sign-out or a switch of person is dropped. */
let current: string | null | undefined;

/**
 * Mount once, in the shell. On sign-in the guest bag moves into the
 * account's Medusa cart through M2's `/store/identity/cart`; on sign-out the
 * device lets go of the account's cart and the Medusa session. A session
 * read that failed is never taken for a sign-out.
 */
export function useBagSignIn(): void {
  const userId = identityFromSession(auth().useSession());

  useEffect(() => {
    if (userId === undefined) return;
    current = userId;
    void hydrateBag().then(async () => {
      if (current !== userId) return;
      const action = bagSessionAction(userId, bagStore.getState());
      if (userId === null) {
        setCommerceSignedIn(false);
        (await import('../storefront/commerce-session')).commerceSession().signOut();
        if (action.kind === 'forget') bagStore.getState().forget();
        return;
      }
      if (action.kind !== 'merge') return;
      setCommerceSignedIn(true);
      const result = await (await import('../storefront/commerce-session')).commerceSession().signIn(action.guestCartId);
      if (current !== userId) return;
      if (!result.ok) {
        // The guest bag stays on the device and is handed over on the next start.
        console.warn(`[bag] could not open the account bag: ${result.reason}`);
        return;
      }
      bagStore.getState().adopt(result.data.cart as never, result.data.customerId);
      await bagStore.getState().load();
    });
  }, [userId]);
}
