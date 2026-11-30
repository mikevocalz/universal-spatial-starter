'use client';
import { useEffect } from 'react';
import { useStore } from 'zustand';
import { createBagStore, type BagState } from '@acme/commerce/bag-store';
import { createCheckoutStore, type CheckoutState } from '@acme/commerce/checkout-store';
import type { CommerceClient } from '@acme/commerce/client';
import { commerceConfig, commerceStorage } from './commerce-env';

// One bag and one checkout per app, shared by every screen and the global
// action's count. The Medusa SDK loads on the first bag or product read, so a
// route that only shows the count never downloads it.

let signedIn = false;
let client: Promise<CommerceClient> | null = null;

export function commerceClient(): Promise<CommerceClient> {
  client ??= import('@acme/commerce/client').then(({ createCommerceClient }) =>
    createCommerceClient({
      ...commerceConfig(),
      customerToken: async () => (signedIn ? (await import('./commerce-session')).customerToken() : null),
    }),
  );
  return client;
}

/** Set by the sign-in effect (account/bag-sign-in.ts): whether calls carry the customer's Medusa token. */
export function setCommerceSignedIn(value: boolean): void {
  signedIn = value;
}

const storage = commerceStorage();
export const bagStore = createBagStore({ client: commerceClient, storage });
export const checkoutStore = createCheckoutStore({ client: commerceClient, bag: bagStore, storage });

let hydrated: Promise<void> | null = null;
/** Reads the stored cart id back, then the cart from Medusa. Once per app start. */
export function hydrateBag(): Promise<void> {
  hydrated ??= Promise.resolve(bagStore.persist.rehydrate()).then(() => bagStore.getState().load());
  return hydrated;
}

export function useBag<T>(selector: (state: BagState) => T): T {
  useEffect(() => {
    void hydrateBag();
  }, []);
  return useStore(bagStore, selector);
}

/** Pieces in the bag, for the global action. The stored count shows before the cart loads. */
export const useBagCount = (): number => useBag((s) => s.count);

export function useCheckout<T>(selector: (state: CheckoutState) => T): T {
  useEffect(() => {
    void checkoutStore.persist.rehydrate();
  }, []);
  return useStore(checkoutStore, selector);
}
