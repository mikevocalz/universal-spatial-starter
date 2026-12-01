import { cacheLife, cacheTag } from 'next/cache';
import { SEED_PRODUCTS, type SeedProduct } from '@acme/assets/seed/catalog';
import type { ImageRef } from '@acme/app/content/model';
import { MATERIALS } from '@acme/app/storefront/materials';
import { productDetail, type ProductDetail } from '@acme/app/storefront/product-detail';
import { isStarterCatalogPhoto, starterCatalogPhotos } from '@acme/app/storefront/starter-catalog-photos';
import {
  answeringHandles,
  collectionSlug,
  pieceCountFor,
  pieceFromDetail,
  pieceFromSeed,
  type ClothPage,
  type PieceCard,
} from '@acme/app/screens/labs/directions/a/model';

/**
 * The product as Medusa serves it (Payload content included), the same read
 * and the same cache tags as the store's product route
 * (app/(shell)/products/[slug]/page.tsx `cachedProduct`), so Medusa's
 * subscriber and Payload's products hook revalidate these pages too.
 * Calls `createCommerceClient(...).products.byHandle`
 * (packages/commerce/storefront/client.ts).
 */
async function cachedDetail(handle: string): Promise<ProductDetail | null> {
  'use cache';
  cacheTag(`product:${handle}`, 'products');
  const baseUrl = process.env.MEDUSA_BACKEND_URL ?? process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL;
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY;
  if (!baseUrl || !publishableKey) {
    cacheLife('hours');
    return null;
  }
  try {
    const { createCommerceClient } = await import('@acme/commerce/storefront/client');
    const product = await createCommerceClient({ baseUrl, publishableKey }).products.byHandle(handle);
    if (!product) {
      cacheLife('minutes');
      return null;
    }
    cacheLife('max');
    return productDetail(product, 'web');
  } catch {
    cacheLife('hours');
    return null;
  }
}

const seedBySlug = new Map<string, SeedProduct>(SEED_PRODUCTS.map((p) => [p.slug, p]));
const hasPackshot = (slug: string) => isStarterCatalogPhoto(`${slug}-packshot.jpg`);

/** The served pack files (app/api/catalog-photos), for a piece Medusa did not return. */
function seedGallery(seed: SeedProduct): ImageRef[] {
  return starterCatalogPhotos(seed.slug, seed.title);
}

export async function piece(handle: string): Promise<{ card: PieceCard; detail: ProductDetail | null } | null> {
  const seed = seedBySlug.get(handle);
  const detail = await cachedDetail(handle);
  if (detail) return { card: pieceFromDetail(detail, seed), detail };
  return seed ? { card: pieceFromSeed(seed, seedGallery(seed)), detail: null } : null;
}

export async function pieces(handles: readonly string[]): Promise<PieceCard[]> {
  const read = await Promise.all(handles.map((h) => piece(h)));
  return read.flatMap((r) => (r ? [r.card] : []));
}

/** The ten pages of the book, in the store's material order. */
export async function clothPages(): Promise<ClothPage[]> {
  const answers = answeringHandles(SEED_PRODUCTS, hasPackshot);
  const pages = await Promise.all(
    MATERIALS.map(async (material, i) => {
      const handle = answers.get(material.id);
      const read = handle ? await piece(handle) : null;
      return read ? { material, page: i + 1, pieceCount: pieceCountFor(SEED_PRODUCTS, material.id), answer: read.card } : null;
    }),
  );
  return pages.flatMap((p) => (p ? [p] : []));
}

export const LEAD_HANDLES = ['arc-sofa', 'form-lounge-chair', 'solace-swivel-chair', 'terra-dining-table', 'drift-daybed', 'halo-floor-lamp'] as const;

export const COLLECTIONS = [...new Set(SEED_PRODUCTS.map((p) => p.collection))].map((name) => ({ name, slug: collectionSlug(name) }));

export function collectionHandles(slug: string): { name: string; handles: string[] } | null {
  const found = COLLECTIONS.find((c) => c.slug === slug);
  return found ? { name: found.name, handles: SEED_PRODUCTS.filter((p) => p.collection === found.name).map((p) => p.slug) } : null;
}

/** Every handle the direction links to: the seed catalog. */
export const SEED_HANDLES = SEED_PRODUCTS.map((p) => p.slug);
