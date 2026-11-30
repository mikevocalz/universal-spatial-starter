import * as SecureStore from 'expo-secure-store';
import { APP_ORIGIN, NATIVE_TOKEN_KEY, createAuth, type Auth, type SessionTokenStore } from '@acme/auth';
import { nativePasskeyAuthenticator, nativePasskeyAvailable } from './native-passkey';

let cached: Auth | undefined;

/**
 * The web origin that serves `/payload-api/auth`, from `EXPO_PUBLIC_APP_URL`
 * (apps/mobile/.env.example). A public URL, not a secret.
 */
export function authOrigin(): string {
  return process.env.EXPO_PUBLIC_APP_URL ?? 'http://localhost:3000';
}

/**
 * The session token lives in the Keychain (iOS) or the Keystore-backed
 * store (Android) through SecureStore, never in AsyncStorage or MMKV.
 * Readable only while the device is unlocked, and never synced to iCloud.
 */
const tokenStore: SessionTokenStore = {
  get: () => SecureStore.getItemAsync(NATIVE_TOKEN_KEY),
  set: (token) => SecureStore.setItemAsync(NATIVE_TOKEN_KEY, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  clear: () => SecureStore.deleteItemAsync(NATIVE_TOKEN_KEY),
};

/** The shared auth client: bearer token and app origin per CONTRACT.md "Sessions". */
export function auth(): Auth {
  cached ??= createAuth({
    baseURL: authOrigin(),
    tokenStore,
    appOrigin: APP_ORIGIN,
    ...(nativePasskeyAvailable() ? { passkeyAuthenticator: nativePasskeyAuthenticator } : {}),
  });
  return cached;
}

export function isPasskeySupported(): boolean {
  return nativePasskeyAvailable();
}
