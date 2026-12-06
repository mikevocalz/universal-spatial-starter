import { fn } from 'storybook/test';
import type { auth as realAuth, EntitlementsTransport } from '../auth-client.web';

const signedOut = {
  user: null,
  isPending: false,
  error: null,
  refetch: () => undefined,
};

const offlineAuth: Pick<ReturnType<typeof realAuth>, 'useSession' | 'sessionHeaders'> = {
  useSession: () => signedOut,
  sessionHeaders: async () => ({}),
};

// Stories can replace this default with their own session. No authentication
// request can escape to the live application from the component preview.
export const auth = fn<typeof realAuth>(() => offlineAuth as ReturnType<typeof realAuth>).mockName('auth');

export function authOrigin(): string {
  return globalThis.location?.origin ?? 'http://localhost:3000';
}

export function isPasskeySupported(): boolean {
  return typeof globalThis.PublicKeyCredential !== 'undefined';
}

export function entitlementsTransport(): EntitlementsTransport {
  return { baseUrl: authOrigin(), credentials: 'include' };
}

export function payloadTransport(): EntitlementsTransport {
  return entitlementsTransport();
}
