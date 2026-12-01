'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { useInstanceStore, useStore } from '@acme/ui';
import { SharedElementSource } from '@acme/ui/motion-recipes';
import { Photo } from '@acme/ui/Photo';
import { Pressable, Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { imageRef } from '../../content/model';
import { photoSource } from '../../content/PageSections';
import { entryPath } from '../../navigation/registry';
import { commerceClient } from '../../storefront/bag';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { formatMoney } from '../../storefront/money';
import { productDetail } from '../../storefront/product-detail';
import { loadWishlist, setSaved, useWishlist } from '../../storefront/wishlist';
import { CommercePage, LinesSkeleton, StateBlock } from './parts';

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
        <StateBlock id="wishlist-signed-out" heading={wishlistCopy.signedOutHeading} body={wishlistCopy.signedOutBody} action={wishlistCopy.signIn} href={entryPath('sign-in')} />
      </CommercePage>
    );
  }
  if ((status === 'error' || failed) && !products) {
    return (
      <CommercePage title={title}>
        <StateBlock id="wishlist-failed" heading={wishlistCopy.loadFailedHeading} body={wishlistCopy.loadFailedBody} action={wishlistCopy.retry} onPress={() => {
            store.setState((s) => ({ failed: false, attempt: s.attempt + 1 }));
            void loadWishlist();
          }} />
      </CommercePage>
    );
  }
  if (status === 'ready' && ids.length === 0) {
    return (
      <CommercePage title={title}>
        <StateBlock id="wishlist-empty" heading={wishlistCopy.emptyHeading} body={wishlistCopy.emptyBody} action={wishlistCopy.shopAction} href={entryPath('shop')} />
      </CommercePage>
    );
  }
  if (!products) return <CommercePage title={title}><LinesSkeleton label={wishlistCopy.loading} /></CommercePage>;
  return (
    <CommercePage title={title} wide>
      <View role="list" className="gap-6 md:flex-row md:flex-wrap">
        {ids.map((id) => {
          const product = products.find((p) => p.id === id);
          return <WishlistCard key={id} id={id} product={product ?? null} />;
        })}
      </View>
    </CommercePage>
  );
}

function WishlistCard({ id, product }: { id: string; product: StoreProductWithContent | null }) {
  const detail = product ? productDetail(product, Platform.OS === 'web' ? 'web' : 'app') : null;
  const image = detail?.content.gallery[0] ?? (product?.thumbnail ? imageRef({ url: product.thumbnail, alt: product.title }) : null);
  const name = detail?.content.title ?? wishlistCopy.noLongerSold;
  return (
    <View role="listitem" className="gap-3 md:w-72">
      {product ? (
        <Link href={`/products/${product.handle}`}>
          <View className="gap-2">
            {image ? (
              <SharedElementSource id={product.handle} className="w-full">
                <Photo image={photoSource(image)} alt={image.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 48rem) 18rem, 100vw" />
              </SharedElementSource>
            ) : <View className="aspect-[4/5] w-full bg-surface-sunken" />}
            <Text className="font-display text-lg font-semibold text-text">{name}</Text>
            {detail?.priceFrom ? <Text className="font-sans text-base tabular-nums lining-nums text-text">{formatMoney(detail.priceFrom)}</Text> : null}
          </View>
        </Link>
      ) : (
        <Text className="font-sans text-base text-text-muted">{name}</Text>
      )}
      <Pressable role="button" aria-label={wishlistCopy.remove(name)} onPress={() => void setSaved(id, false)} className="min-h-11 justify-center self-start focus-visible:outline-2 focus-visible:outline-focus">
        <Text className="font-sans text-base text-text underline">{wishlistCopy.unsave}</Text>
      </Pressable>
    </View>
  );
}
