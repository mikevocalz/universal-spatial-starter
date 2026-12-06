import { cacheLife, cacheTag } from 'next/cache';
import { readDatabaseUrl } from '@acme/payload/env';
import { catalogProductDetail } from '@acme/app/storefront/product-detail';
import { PAGE_SIZE } from '@acme/app/content/published-catalog';

export async function initialCatalog() {
  'use cache';
  cacheLife('hours');
  cacheTag('products');
  if (!readDatabaseUrl(process.env) || process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY) return undefined;
  try {
    const { publishedCatalogStart } = await import('@acme/payload/storefront/published');
    const { docs, ...page } = await publishedCatalogStart(PAGE_SIZE);
    const products = docs.map(doc => catalogProductDetail(doc, 'web')).filter(product => product !== null);
    return { ...page, products };
  } catch {
    // The screen can still request the public catalog when prerendering is offline.
    return undefined;
  }
}
