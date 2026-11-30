import { cacheLife, cacheTag } from 'next/cache';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import type { Load } from '@acme/app/content/load';
import { ProductScreen } from '@acme/app/screens/roots/ProductScreen';
import { productDetail, type ProductDetail } from '@acme/app/storefront/product-detail';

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
  const baseUrl = process.env.MEDUSA_BACKEND_URL ?? process.env.NEXT_PUBLIC_MEDUSA_URL;
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY;
  if (!baseUrl || !publishableKey) {
    cacheLife('hours');
    return undefined;
  }
  try {
    const { createCommerceClient } = await import('@acme/commerce/client');
    const product = await createCommerceClient({ baseUrl, publishableKey }).products.byHandle(handle);
    cacheLife('max');
    return product ? { state: 'ready', value: productDetail(product, 'web') } : { state: 'missing' };
  } catch {
    cacheLife('hours');
    return undefined;
  }
}

export default async function Page({ params }: Params) {
  const { slug } = await params;
  // Keyed so moving between two products starts a fresh read.
  return <ProductScreen key={slug} handle={slug} initial={await cachedProduct(slug)} />;
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const cached = await cachedProduct(slug);
  if (cached?.state === 'ready') return { title: cached.value.content.title, description: cached.value.content.designNote };
  const seed = SEED_PRODUCTS.find((product) => product.slug === slug);
  return seed ? { title: seed.title, description: seed.designNote } : {};
}
