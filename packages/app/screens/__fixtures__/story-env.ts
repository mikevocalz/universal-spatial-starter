// Shared setup for the packages/app commerce stories (web render tests run by
// apps/storybook's vitest project). Each story runs offline, the way CI does:
// fetch rejects, so the stores' Medusa reads fail and a screen shows the
// state the story set. The signed-in person comes from the mocked
// account/auth-client (sb.mock in apps/storybook/.storybook/preview.ts).
import type { Auth } from '@acme/auth';
import { mocked, spyOn } from 'storybook/test';
import { auth } from '../../account/auth-client';
import { bagStore, hydrateBag } from '../../storefront/bag';
import { checkoutStore } from '../../storefront/checkout';
import { wishlistStore } from '../../storefront/wishlist';

type Session = ReturnType<Auth['useSession']>;

export const SIGNED_OUT: Session = { user: null, isPending: false, error: null, refetch: () => undefined };
export const SIGNED_IN: Session = {
  ...SIGNED_OUT,
  user: { id: 'user_ada', email: 'ada@example.com', name: 'Ada Lovelace', emailVerified: true },
};

/** Every request fails as it would with no network. Returns the spy, restored by the cleanup. */
export function goOffline() {
  const spy = spyOn(globalThis, 'fetch').mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));
  return spy;
}

/** The session every screen's `auth().useSession()` answers with, for this story. */
export function setStorySession(session: Session): void {
  // The screens call only these two; the rest of Auth is sign-in UI.
  const stand: Pick<Auth, 'useSession' | 'sessionHeaders'> = { useSession: () => session, sessionHeaders: async () => ({}) };
  mocked(auth).mockReturnValue(stand as Auth);
}

/**
 * Empties the bag, checkout and wishlist stores and the device storage they
 * persist to, then reads the (empty) stored bag once so the screens' own
 * hydration cannot overwrite what the story sets next.
 */
export async function resetCommerce(): Promise<void> {
  try {
    window.localStorage.removeItem('atelier-bag');
    window.localStorage.removeItem('atelier-checkout');
  } catch {
    // Blocked storage: the stores keep an in-memory copy.
  }
  await hydrateBag();
  bagStore.setState({ cart: null, cartId: null, count: 0, owner: null, status: 'ready', error: null, busy: false });
  checkoutStore.getState().reset();
  wishlistStore.setState({ productIds: [], status: 'idle', pending: [] });
}

/** Story `beforeEach`: offline, signed out unless the story says otherwise, empty stores. */
export async function commerceStoryEnv(session: Session = SIGNED_OUT): Promise<() => void> {
  const fetchSpy = goOffline();
  setStorySession(session);
  await resetCommerce();
  return () => fetchSpy.mockRestore();
}
