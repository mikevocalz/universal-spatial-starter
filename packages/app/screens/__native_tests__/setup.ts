/// <reference types="jest" />
// Every native render test runs offline: CI has no Medusa or Payload, and a
// screen that reaches for the network must fail the way a phone with no
// signal does (fetch rejects), never hang or reach a real host.

// expo-secure-store is a native module (Keychain, Keystore) that jest-expo
// does not stub; the bag and checkout stores persist their ids through it.
// An in-memory map stands in, emptied before each test.
jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    getItemAsync: async (key: string) => items.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void items.set(key, value),
    deleteItemAsync: async (key: string) => void items.delete(key),
    __reset: () => items.clear(),
  };
});

// Stripe's PaymentSheet is a TurboModule; the package ships this mock for jest.
jest.mock('@stripe/stripe-react-native', () => jest.requireActual('@stripe/stripe-react-native/jest/mock.js'));

const offline = () => Promise.reject(new TypeError('Network request failed'));

beforeEach(() => {
  globalThis.fetch = jest.fn(offline) as unknown as typeof fetch;
  (jest.requireMock('expo-secure-store') as { __reset: () => void }).__reset();
});
