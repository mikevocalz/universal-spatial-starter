import * as SecureStore from 'expo-secure-store';
import { APP_ORIGIN, BAG_MERGE_PATH, NATIVE_TOKEN_KEY, createAuth, type Auth, type SessionTokenStore } from '@acme/auth';
import type { EntitlementsTransport } from './auth-client.web';
import type { MergeTransport } from './guest-bag-merge';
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

/** The guest bag merge from native: the bearer token and app origin go in by hand. */
export function bagMergeTransport(): MergeTransport {
  return {
    url: `${authOrigin()}${BAG_MERGE_PATH}`,
    fetch: (url, init) => fetch(url, init),
    credentials: 'omit',
    headers: () => auth().sessionHeaders(),
  };
}

/** The entitlements check from native: the bearer token and app origin, no cookies (CONTRACT.md, "Sessions"). */
export function entitlementsTransport(): EntitlementsTransport {
  return { baseUrl: authOrigin(), credentials: 'omit', headers: () => auth().sessionHeaders() };
}

/** Payload's REST API from native (the Inbox, W8): the bearer token and app origin, no cookies. */
export function payloadTransport(): EntitlementsTransport {
  return { baseUrl: authOrigin(), credentials: 'omit', headers: () => auth().sessionHeaders() };
}
