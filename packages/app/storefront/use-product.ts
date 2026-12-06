'use client';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { fetchProductDocument, type Load } from '../content/load';
import { contentOrigin } from '../content/origin';
import { commerceConfig } from './commerce-env';
import { commerceClient } from './bag';
import { catalogProductDetail, productDetail, type ProductDetail } from './product-detail';

export async function readProduct(handle: string): Promise<Load<ProductDetail>> {
  const surface = Platform.OS === 'web' ? 'web' : 'app';
  if (!commerceConfig().publishableKey) {
    const result = await fetchProductDocument(contentOrigin(), handle);
    if (result.state !== 'ready') return result;
    const value = catalogProductDetail(result.value, surface);
    return value ? { state: 'ready', value } : { state: 'missing' };
  }
  try {
    const product = await (await commerceClient()).products.byHandle(handle);
    return product ? { state: 'ready', value: productDetail(product, surface) } : { state: 'missing' };
  } catch {
    return { state: 'error' };
  }
}

/**
 * A product page's data from Medusa, Payload content included. It reads on
 * mount even when the web server rendered `initial`, because stock and price
 * move between cache revalidations, and again whenever the app or tab comes
 * back to the foreground. A refresh that fails keeps what is on screen.
 */
export function useProduct(handle: string, initial?: Load<ProductDetail>): { load: Load<ProductDetail>; retry: () => void } {
  const store = useInstanceStore<{ load: Load<ProductDetail>; attempt: number }>(() => ({ load: initial ?? { state: 'loading' }, attempt: 0 }));
  const load = useStore(store, (s) => s.load);
  const attempt = useStore(store, (s) => s.attempt);

  useEffect(() => {
    let live = true;
    void readProduct(handle).then((next) => {
      if (live) store.setState((s) => ({ load: next.state === 'error' && s.load.state === 'ready' ? s.load : next }));
    });
    return () => {
      live = false;
    };
  }, [attempt, handle, store]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') store.setState((s) => ({ attempt: s.attempt + 1 }));
    });
    return () => subscription.remove();
  }, [store]);

  return { load, retry: () => store.setState((s) => ({ load: s.load.state === 'ready' ? s.load : { state: 'loading' }, attempt: s.attempt + 1 })) };
}
