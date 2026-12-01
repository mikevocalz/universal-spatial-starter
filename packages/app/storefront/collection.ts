// A collection landing from two systems, like a product page
// (product-detail.ts). Medusa owns which pieces are in the collection, its
// name and every price. Payload owns what the shopper reads and sees about
// it: the page `collection-<handle>` gives the hero photograph, the designer
// note (the hero body) and any B2 bento. Imports no React, so Node, Metro and
// Next all load it.
import type { StoreCollection, StoreProductWithContent } from '@acme/commerce/storefront/types';
import type { Load } from '../content/load.ts';
import type { ImageRef, Link, PageView, ProductView, Section, Surface } from '../content/model.ts';
import type { Money } from './money.ts';
import { productDetail } from './product-detail.ts';

export interface CollectionPiece {
  readonly handle: string;
  readonly title: string;
  readonly image: ImageRef | null;
  /** The packshot when the gallery has one; a room photograph never stands in a packshot row. */
  readonly packshot: ImageRef | null;
  readonly priceFrom: Money | null;
  /** The materials Payload lists for it, swatch keys in the merchant's order. */
  readonly cloths: readonly string[];
  readonly dimensionsMm: ProductView['dimensionsMm'];
}

export interface CollectionHero {
  readonly heading: string;
  /** The designer's note, from the page hero's body. */
  readonly note: string;
  readonly image: ImageRef | null;
  readonly action: Link | null;
}

export interface CollectionView {
  readonly handle: string;
  readonly title: string;
  /** How many published pieces Medusa reports for the collection. */
  readonly pieceCount: number;
  /** Null when Payload has no published landing page, or did not answer. */
  readonly hero: CollectionHero | null;
  /** The landing page's blocks (a B2 bento, text, a call to action). */
  readonly sections: readonly Section[];
  readonly pieces: readonly CollectionPiece[];
}

/**
 * A landing's six states. `missing` is "no such collection", `error` is "the
 * store did not answer", `offline` is "this device has no connection". The
 * empty state is a `ready` view with no pieces.
 */
export type CollectionLoad = Load<CollectionView> | { readonly state: 'offline' };

/** The Payload page that carries a collection's words and photographs. */
export const collectionPageSlug = (handle: string): string => `collection-${handle}`;

/** "Soft Forms" to "soft-forms", the rule Medusa's seed names collection handles by (apps/medusa/src/scripts/seed-catalog.ts). */
export const collectionHandle = (title: string): string => title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function piece(product: StoreProductWithContent, surface: Surface): CollectionPiece {
  const detail = productDetail(product, surface);
  const { gallery, materials, dimensionsMm, title } = detail.content;
  const packshot = gallery.find((image) => (image.kind === 'bundled' ? image.key : image.url).includes('packshot')) ?? null;
  return { handle: product.handle, title, image: gallery[0] ?? null, packshot, priceFrom: detail.priceFrom, cloths: materials.map((m) => m.key), dimensionsMm };
}

export function collectionView(
  collection: Pick<StoreCollection, 'handle' | 'title'>,
  products: { readonly products: readonly StoreProductWithContent[]; readonly count: number },
  page: Load<PageView>,
  surface: Surface,
): CollectionView {
  const view = page.state === 'ready' ? page.value : null;
  const hero = view?.hero;
  return {
    handle: collection.handle,
    title: collection.title,
    pieceCount: products.count,
    hero: hero ? { heading: hero.heading, note: hero.body, image: hero.impact === 'low' ? null : hero.image, action: hero.action } : null,
    sections: view?.sections ?? [],
    pieces: products.products.map((product) => piece(product, surface)),
  };
}

export interface CollectionSources {
  readonly collection: (handle: string) => Promise<StoreCollection | null>;
  readonly products: (collectionId: string) => Promise<{ products: StoreProductWithContent[]; count: number }>;
  /** The Payload landing page; a failure here costs the hero, never the pieces. */
  readonly page: (slug: string) => Promise<Load<PageView>>;
  /** False when the device knows it has no connection (`navigator.onLine`). */
  readonly online?: () => boolean;
}

/** A thrown fetch with no HTTP status never reached a server. */
const unreachable = (error: unknown) => {
  const status = (error as { status?: unknown } | null)?.status;
  const kind = (error as { kind?: unknown } | null)?.kind;
  return status === undefined && (kind === undefined || kind === 'unavailable');
};

export async function readCollection(handle: string, sources: CollectionSources, surface: Surface): Promise<CollectionLoad> {
  if (sources.online && !sources.online()) return { state: 'offline' };
  try {
    const collection = await sources.collection(handle);
    if (!collection) return { state: 'missing' };
    const [products, page] = await Promise.all([
      sources.products(collection.id),
      sources.page(collectionPageSlug(collection.handle)).catch((): Load<PageView> => ({ state: 'error' })),
    ]);
    return { state: 'ready', value: collectionView(collection, products, page, surface) };
  } catch (error) {
    if (sources.online && !sources.online()) return { state: 'offline' };
    return unreachable(error) && surface === 'app' ? { state: 'offline' } : { state: 'error' };
  }
}
