import * as SecureStore from 'expo-secure-store';
import { atelierDemo } from './demo-mode';
import type { StateStorage } from 'zustand/middleware';

/** The app's view of Medusa: public values only (root .env.example and its staging and production copies). The key names the app sales channel. */
export function commerceConfig() {
  return {
    baseUrl: process.env.EXPO_PUBLIC_MEDUSA_BACKEND_URL ?? 'http://localhost:9000',
    publishableKey: process.env.EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? '',
  };
}

export function usesMedusaCatalog(): boolean {
  return !atelierDemo && Boolean(commerceConfig().publishableKey);
}

export const stripePublishableKey = (): string => process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

/**
 * The cart id is a guest's only credential for their cart (docs/AUTH-CONTRACT.md,
 * "Guest cart merge"), so it goes to the Keychain or Keystore through SecureStore,
 * readable only while the device is unlocked and never synced off it.
 */
export function commerceStorage(): StateStorage {
  const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
  return {
    getItem: (key) => SecureStore.getItemAsync(key, options),
    setItem: (key, value) => SecureStore.setItemAsync(key, value, options),
    removeItem: (key) => SecureStore.deleteItemAsync(key, options),
  };
}
