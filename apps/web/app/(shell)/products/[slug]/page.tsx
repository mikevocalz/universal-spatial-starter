import { readDatabaseUrl } from '@acme/payload/env';
import { cacheLife, cacheTag } from 'next/cache';
import { Suspense } from 'react';
import { P } from '@acme/ui/tw';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import type { Load } from '@acme/app/content/load';
import { ProductScreen } from '@acme/app/screens/roots/ProductScreen';
import { catalogProductDetail, productDetail, type ProductDetail } from '@acme/app/storefront/product-detail';
import { isProductHandle } from '../../../../lib/revalidate.ts';

type Params = { params: Promise<{ slug: string }> };

// The root layout requires static output (ensureStatic = 'navigation'), which
// needs at least one parameter set: the seed catalog's handles. A handle
// published later is generated on its first request.
export function generateStaticParams() {
  return SEED_PRODUCTS.map((product) => ({ slug: product.slug }));
}

/**
 * The product as Medusa serves it, Payload content included, cached under
 * `product:<handle>`: Medusa's subscriber and Payload's products hook call
 * /api/revalidate with that tag when either side changes. The screen reads
 * the product again in the browser for live stock. A read that fails (Medusa
 * down at build time) is cached for an hour only, and the browser read
 * fills the page.
 */
async function cachedProduct(handle: string): Promise<Load<ProductDetail> | undefined> {
  'use cache';
  cacheTag(`product:${handle}`, 'products');
  const baseUrl = process.env.MEDUSA_BACKEND_URL ?? process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL;
  const demoMode = process.env.ATELIER_DEMO_STORE === 'true';
  const publishableKey = demoMode ? undefined : process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY;
  if (!publishableKey && readDatabaseUrl(process.env)) {
    cacheLife('hours');
    try {
      const { publishedDocument } = await import('@acme/payload/storefront/published');
      const doc = await publishedDocument('products', handle);
      const value = doc && catalogProductDetail(doc, 'web', demoMode);
      return value ? { state: 'ready', value } : undefined;
    } catch { return undefined; }
  }
  if (!baseUrl || !publishableKey) {
    cacheLife('hours');
    return undefined;
  }
  try {
    const { createCommerceClient } = await import('@acme/commerce/storefront/client');
    const product = await createCommerceClient({ baseUrl, publishableKey }).products.byHandle(handle);
    if (!product) {
      // Not sold (yet): a short life, so a product published later is not stuck behind a missed revalidation.
      cacheLife('minutes');
      return { state: 'missing' };
    }
    cacheLife('max');
    return { state: 'ready', value: productDetail(product, 'web') };
  } catch {
    cacheLife('hours');
    return undefined;
  }
}

export default function Page({ params }: Params) {
  return <Suspense fallback={<P role="status" className="px-4 py-8 text-text-muted">Loading product…</P>}><ProductRoute params={params} /></Suspense>;
}

async function ProductRoute({ params }: Params) {
  const { slug } = await params;
  // A path that cannot be a handle never reaches Medusa or the cache.
  const initial = isProductHandle(slug) ? await cachedProduct(slug) : { state: 'missing' as const };
  // Keyed so moving between two products starts a fresh read.
  return <ProductScreen key={slug} handle={slug} initial={initial} />;
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const cached = isProductHandle(slug) ? await cachedProduct(slug) : undefined;
  if (cached?.state === 'ready') return { title: cached.value.content.title, description: cached.value.content.designNote };
  const seed = SEED_PRODUCTS.find((product) => product.slug === slug);
  return seed ? { title: seed.title, description: seed.designNote } : {};
}
