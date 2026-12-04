'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { Button } from '@acme/ui/Button';
import { LazyEmptyState as EmptyState } from '../../content/lazy-empty-state';
import { LinkButton } from '@acme/ui/LinkButton';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { auth } from '../../account/auth-client';
import { entryPath } from '../../navigation/registry';
import { commerceClient } from '../../storefront/bag';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { loadWishlist, useWishlist } from '../../storefront/wishlist';
import { CommercePage, LinesSkeleton } from './surface';
import { WishlistRows } from './wishlist-rows';

/**
 * Saved pieces. The ids are Payload's (the wishlist collection, keyed by
 * Medusa product id); names, photographs and prices are read from Medusa
 * with each product's Payload content, the same as the product page.
 */
export function WishlistScreen() {
  const session = auth().useSession();
  const signedIn = session.user !== null;
  const ids = useWishlist((s) => s.productIds);
  const status = useWishlist((s) => s.status);
  const store = useInstanceStore<{ products: readonly StoreProductWithContent[] | null; failed: boolean; attempt: number }>(() => ({ products: null, failed: false, attempt: 0 }));
  const products = useStore(store, (s) => s.products);
  const failed = useStore(store, (s) => s.failed);
  const attempt = useStore(store, (s) => s.attempt);
  const key = ids.join(',');

  const userId = session.user?.id ?? null;
  useEffect(() => {
    store.setState({ products: null, failed: false });
    if (userId) void loadWishlist();
  }, [userId, store]);
  useEffect(() => {
    if (status !== 'ready') return;
    let live = true;
    void (async () => {
      try {
        const found = await (await commerceClient()).products.byIds(key ? key.split(',') : []);
        if (live) store.setState({ products: found, failed: false });
      } catch {
        if (live) store.setState({ failed: true });
      }
    })();
    return () => {
      live = false;
    };
  }, [status, key, attempt, store]);

  const title = Platform.OS === 'web' ? wishlistCopy.webTitle : wishlistCopy.title;
  if (session.isPending) return <CommercePage title={title}><LinesSkeleton label={wishlistCopy.loading} /></CommercePage>;
  if (!signedIn || status === 'signed-out') {
    return (
      <CommercePage title={title}>
        <EmptyState
          titleLevel={2}
          title={wishlistCopy.signedOutHeading}
          description={wishlistCopy.signedOutBody}
          action={<LinkButton href={entryPath('sign-in')} title={wishlistCopy.signIn} />}
        />
      </CommercePage>
    );
  }
  if ((status === 'error' || failed) && !products) {
    return (
      <CommercePage title={title}>
        <EmptyState
          titleLevel={2}
          title={wishlistCopy.loadFailedHeading}
          description={wishlistCopy.loadFailedBody}
          action={<Button title={wishlistCopy.retry} onPress={() => {
            store.setState((s) => ({ failed: false, attempt: s.attempt + 1 }));
            void loadWishlist();
          }} />}
        />
      </CommercePage>
    );
  }
  if (status === 'ready' && ids.length === 0) {
    return (
      <CommercePage title={title}>
        <EmptyState
          titleLevel={2}
          motif="empty"
          title={wishlistCopy.emptyHeading}
          description={wishlistCopy.emptyBody}
          action={<LinkButton href={entryPath('shop')} title={wishlistCopy.shopAction} />}
        />
      </CommercePage>
    );
  }
  if (!products) return <CommercePage title={title}><LinesSkeleton label={wishlistCopy.loading} /></CommercePage>;
  return (
    <CommercePage title={title} wide>
      <WishlistRows ids={ids} products={products} />
    </CommercePage>
  );
}
