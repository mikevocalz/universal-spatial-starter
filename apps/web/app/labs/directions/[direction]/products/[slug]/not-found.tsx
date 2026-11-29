import type { Metadata } from 'next';
import { LEAD_PRODUCTS } from '@acme/app/storefront/catalog';
import { productCopy } from '@acme/app/storefront/copy/product';
import { IndexNotFound } from '@acme/app/screens/labs/directions/IndexProduct';
import { basePath } from '../../directions';

export const metadata: Metadata = { title: productCopy.notFoundHeading, robots: { index: false } };

/**
 * An unknown product slug (`notFound()` in this segment's page). The root
 * not-found sends visitors to the starter, so the storefront has its own:
 * the six pieces that exist. Index is the only direction left (directions.ts).
 */
export default function ProductNotFound() {
  return <IndexNotFound base={basePath('index')} products={LEAD_PRODUCTS} />;
}
