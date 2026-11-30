'use client';
import { useEffect } from 'react';
import { useStore } from 'zustand';
import { createBagStore, type BagState } from '@acme/commerce/storefront/bag-store';
import { createCheckoutStore, type CheckoutState } from '@acme/commerce/storefront/checkout-store';
import type { CommerceClient } from '@acme/commerce/storefront/client';
import { commerceConfig, commerceStorage } from './commerce-env';

// One bag and one checkout per app, shared by every screen and the global
// action's count. The Medusa SDK loads on the first bag or product read; the
// count in the global action is read from the device, so a route that only
// shows it never downloads the SDK or calls Medusa.

let signedIn = false;
let client: Promise<CommerceClient> | null = null;

export function commerceClient(): Promise<CommerceClient> {
  client ??= import('@acme/commerce/storefront/client').then(({ createCommerceClient }) =>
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
/** Saved rooms, read from Payload as the signed-in person, for "Add this room to bag" (M6). Loaded on first use. */
const rooms = async () => {
  const [{ payloadRoomSource }, { entitlementsTransport }] = await Promise.all([import('@acme/commerce/storefront/room-bag'), import('../account/auth-client')]);
  return payloadRoomSource(entitlementsTransport());
};
export const bagStore = createBagStore({ client: commerceClient, rooms, storage });

/** "Add this room to bag": every placed piece as Medusa cart lines in one action. The Spaces screens (W7) call this. */
export function addRoomToBag(roomId: string): ReturnType<BagState['addRoomToBag']> {
  return bagStore.getState().addRoomToBag(roomId);
}
export const checkoutStore = createCheckoutStore({ client: commerceClient, bag: bagStore, storage });

let restored: Promise<void> | null = null;
/** Reads the stored cart id and count back from the device. Once per app start; no network. */
export function restoreBag(): Promise<void> {
  restored ??= Promise.resolve(bagStore.persist.rehydrate());
  return restored;
}

let hydrated: Promise<void> | null = null;
/** The stored cart id, then the cart from Medusa. Once per app start. */
export function hydrateBag(): Promise<void> {
  hydrated ??= restoreBag().then(() => bagStore.getState().load());
  return hydrated;
}

/** For the bag, checkout and product screens: loads the cart from Medusa. */
export function useBag<T>(selector: (state: BagState) => T): T {
  useEffect(() => {
    void hydrateBag();
  }, []);
  return useStore(bagStore, selector);
}

/**
 * Pieces in the bag, for the global action on every route: the count kept on
 * the device, with no Medusa call. The bag screens refresh it from the cart.
 */
export function useBagCount(): number {
  useEffect(() => {
    void restoreBag();
  }, []);
  return useStore(bagStore, (s) => s.count);
}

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
