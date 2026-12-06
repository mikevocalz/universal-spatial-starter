'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { productImage } from '@acme/assets/images';
import { StorefrontSectionPhoto } from '../StorefrontSectionPhoto';
import { StorefrontSectionPage } from '../StorefrontSectionPage';
import { useBusinessModule } from '../../business/modules-context';
import { commerceConfig } from '../../storefront/commerce-env';
import { imageRef } from '../../content/model';
import { contentOrigin } from '../../content/origin';
import { catalogProductDetail, productDetail, type ProductDetail } from '../../storefront/product-detail';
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

export type SavedProduct = ProductDetail & { thumbnailFallback?: boolean };

async function savedProducts(ids: string[]): Promise<SavedProduct[]> {
  if (!ids.length) return [];
  const surface = Platform.OS === 'web' ? 'web' : 'app';
  if (commerceConfig().publishableKey) {
    const found = await (await commerceClient()).products.byIds(ids);
    return found.map((item) => {
      const detail = productDetail(item, surface);
      if (detail.content.gallery.length) return detail;
      const thumbnail = imageRef({ url: item.thumbnail, alt: detail.content.title });
      return thumbnail ? { ...detail, thumbnailFallback: true, content: { ...detail.content, gallery: [thumbnail] } } : detail;
    });
  }
  // Keep query strings short on accounts with a full wishlist.
  const batches = [];
  for (let start = 0; start < ids.length; start += 40) {
    const batch = ids.slice(start, start + 40);
    const query = new URLSearchParams({ 'where[medusaId][in]': batch.join(','), depth: '1', draft: 'false', limit: String(batch.length) });
    batches.push(fetch(contentOrigin() + '/payload-api/products?' + query, { credentials: 'omit' }).then(async (response) => {
      if (!response.ok) throw new Error('Saved catalog could not load');
      const { docs } = await response.json() as { docs: Record<string, unknown>[] };
      return docs.flatMap((doc) => {
        const detail = catalogProductDetail(doc, surface);
        return detail ? [detail] : [];
      });
    }));
  }
  return (await Promise.all(batches)).flat();
}

export function WishlistScreen() {
  const session = auth().useSession();
  const signedIn = session.user !== null;
  const ids = useWishlist((s) => s.productIds);
  const status = useWishlist((s) => s.status);
  const store = useInstanceStore<{ products: readonly SavedProduct[] | null; failed: boolean; attempt: number }>(() => ({ products: null, failed: false, attempt: 0 }));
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
        const found = await savedProducts(key ? key.split(',') : []);
        if (live) store.setState({ products: found, failed: false });
      } catch {
        if (live) store.setState({ failed: true });
      }
    })();
    return () => {
      live = false;
    };
  }, [status, key, attempt, store]);

  const showroom = useBusinessModule('showroom');
  const title = Platform.OS === 'web' ? wishlistCopy.webTitle : wishlistCopy.title;
  if (session.isPending) return <CommercePage title={title}><LinesSkeleton label={wishlistCopy.loading} /></CommercePage>;
  if (!signedIn || status === 'signed-out') {
    return (
      <StorefrontSectionPage title={title}
        cover={showroom ? <StorefrontSectionPhoto image={productImage('form-lounge-chair', 'lifestyle')} /> : undefined}>
        <EmptyState
          titleLevel={2}
          title={wishlistCopy.signedOutHeading}
          description={wishlistCopy.signedOutBody}
          action={<LinkButton href={entryPath('sign-in')} title={wishlistCopy.signIn} />}
        />
      </StorefrontSectionPage>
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
