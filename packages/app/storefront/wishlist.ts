'use client';
import { Platform } from 'react-native';
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { PAYLOAD_API_PATH } from '@acme/auth';
import { auth, authOrigin } from '../account/auth-client';

// The wishlist stays in Payload, keyed by Medusa product id (Prompt 3,
// section 1), behind packages/payload/src/wishlists/endpoints.ts. The signed-in
// person is the session's, never an id the client sends.

export type WishlistStatus = 'idle' | 'loading' | 'ready' | 'error' | 'signed-out';

interface WishlistState {
  readonly productIds: readonly string[];
  readonly status: WishlistStatus;
  readonly failedId: string | null;
  readonly pending: readonly string[];
}

export const wishlistStore = createStore<WishlistState>(() => ({ productIds: [], status: 'idle', pending: [], failedId: null }));

/** Sign-out or a different person: nothing of the last person's list stays in memory. */
let epoch = 0;
let revision = 0;
export const resetWishlist = (): void => {
  epoch++;
  revision++;
  wishlistStore.setState({ productIds: [], status: 'idle', pending: [], failedId: null });
};

async function call(path: 'mine' | 'toggle', body?: unknown): Promise<Response> {
  return fetch(`${authOrigin()}${PAYLOAD_API_PATH}/wishlists/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(await auth().sessionHeaders()) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
  });
}

const idsFrom = async (response: Response): Promise<readonly string[]> => ((await response.json()) as { wishlist: { productIds: string[] } }).wishlist.productIds;

export async function loadWishlist(): Promise<void> {
  const version = ++revision;
  wishlistStore.setState((s) => ({ status: s.status === 'ready' ? 'ready' : 'loading' }));
  try {
    const response = await call('mine');
    if (version !== revision) return;
    if (response.status === 401) return wishlistStore.setState({ status: 'signed-out', productIds: [] });
    if (!response.ok) return wishlistStore.setState({ status: 'error' });
    const ids = await idsFrom(response);
    if (version === revision) wishlistStore.setState({ status: 'ready', productIds: ids });
  } catch {
    if (version === revision) wishlistStore.setState({ status: 'error' });
  }
}

/** Saves or removes one product; answers whether Payload took the change. */
export async function setSaved(productId: string, saved: boolean): Promise<boolean> {
  if (wishlistStore.getState().pending.includes(productId)) return false;
  const account = epoch;
  wishlistStore.setState((s) => ({ failedId: null, pending: [...s.pending, productId] }));
  try {
    const response = await call('toggle', { productId, saved });
    if (account !== epoch) return false;
    if (response.status === 401) wishlistStore.setState({ status: 'signed-out' });
    if (!response.ok) throw new Error('Wishlist change failed');
    const ids = await idsFrom(response);
    if (account !== epoch) return false;
    revision++;
    wishlistStore.setState({ status: 'ready', productIds: ids });
    return true;
  } catch {
    if (account === epoch) wishlistStore.setState({ failedId: productId });
    return false;
  } finally {
    if (account === epoch) wishlistStore.setState((s) => ({ pending: s.pending.filter((id) => id !== productId) }));
  }
}

export const useWishlist = <T>(selector: (state: WishlistState) => T): T => useStore(wishlistStore, selector);
