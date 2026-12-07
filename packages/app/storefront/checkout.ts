'use client';
import { atelierDemo } from './demo-mode';
import { useEffect } from 'react';
import { useStore } from 'zustand';
import { createCheckoutStore, type CheckoutState } from '@acme/commerce/storefront/checkout-store';
import { bagStore, commerceClient } from './bag';
import { commerceStorage } from './commerce-env';

// The checkout store lives apart from the bag: every route's shell reads the
// bag count, but only checkout, its confirmation and the sign-in effect touch
// the checkout, so the other routes do not load it.

export const checkoutStore = createCheckoutStore({ client: commerceClient, bag: bagStore, storage: commerceStorage(), ...(atelierDemo && { name: "atelier-demo-checkout" }) });

let checkoutRestored: Promise<void> | null = null;
export function restoreCheckout(): Promise<void> {
  checkoutRestored ??= Promise.resolve(checkoutStore.persist.rehydrate());
  return checkoutRestored;
}

export function useCheckout<T>(selector: (state: CheckoutState) => T): T {
  useEffect(() => {
    void restoreCheckout();
  }, []);
  return useStore(checkoutStore, selector);
}
