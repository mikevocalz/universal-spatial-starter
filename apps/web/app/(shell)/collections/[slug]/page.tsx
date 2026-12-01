import type { Metadata } from 'next';
import { cacheLife, cacheTag } from 'next/cache';
import { Suspense } from 'react';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import { PageSkeleton } from '@acme/app/content/states';
import { CollectionScreen } from '@acme/app/screens/roots/CollectionScreen';
import { collectionHandle, collectionPageSlug, readCollection, type CollectionLoad } from '@acme/app/storefront/collection';
import { isCollectionHandle } from '../../../../lib/revalidate.ts';
import { serverCommerce, serverPage } from '../../../../lib/storefront-server';

type Params = { params: Promise<{ slug: string }> };

// The root layout requires static output (ensureStatic = 'navigation'), so
// the seed catalog's six collections are built ahead; a collection a
// merchant adds later is generated on its first request.
export function generateStaticParams() {
  return [...new Set(SEED_PRODUCTS.map((product) => collectionHandle(product.collection)))].map((slug) => ({ slug }));
}

/**
 * The collection as Medusa and Payload serve it, in the server HTML.
 * Tagged `collection:<handle>` and `collections` (Medusa's collection
 * subscriber), `products` (a product moved in or out, or repriced) and
 * `page:collection-<handle>` (Payload's pages hook on publish). A read that
 * could not reach Medusa is cached for minutes only, and the screen reads in
 * the browser meanwhile.
 */
async function cachedCollection(handle: string): Promise<CollectionLoad | undefined> {
  'use cache';
  cacheTag(`collection:${handle}`, 'collections', 'products', `page:${collectionPageSlug(handle)}`);
  const commerce = await serverCommerce();
  if (!commerce) {
    cacheLife('minutes');
    return undefined;
  }
  const load = await readCollection(handle, {
    collection: (h) => commerce.collections.byHandle(h),
    products: (id) => commerce.products.inCollection(id),
    page: serverPage,
  }, 'web');
  if (load.state === 'error' || load.state === 'offline') {
    cacheLife('minutes');
    return undefined;
  }
  // Not sold (yet): a short life, so a collection added later is not stuck behind a missed revalidation.
  if (load.state === 'ready') cacheLife('max');
  else cacheLife('minutes');
  return load;
}

export default function Page({ params }: Params) {
  return <Suspense fallback={<PageSkeleton />}><CollectionRoute params={params} /></Suspense>;
}

async function CollectionRoute({ params }: Params) {
  const { slug } = await params;
  // A path that cannot be a handle never reaches Medusa or the cache.
  const initial = isCollectionHandle(slug) ? await cachedCollection(slug) : { state: 'missing' as const };
  return <CollectionScreen key={slug} handle={slug} initial={initial} />;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const cached = isCollectionHandle(slug) ? await cachedCollection(slug) : undefined;
  if (cached?.state !== 'ready') return {};
  const { title, hero } = cached.value;
  return { title, ...(hero?.note ? { description: hero.note } : {}) };
}
