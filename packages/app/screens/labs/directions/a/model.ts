/**
 * Direction A, "Sample book": what the three screens draw, reduced to plain
 * data the server route hands to the client. Server-safe: no React, no images.
 *
 * Sources, per field:
 * - title, collection, gallery, dimensions: Payload through Medusa's
 *   `payload_product` link (`productDetail`), else the seed;
 * - price: Medusa's calculated price for the US region (`ProductDetail.priceFrom`),
 *   never the seed, never computed here;
 * - which cloth a packshot shows: the seed's first material option. The pack
 *   photographed every piece once, in its first option, so that is the only
 *   cloth a photograph can be said to show.
 */
import type { SeedProduct } from '@acme/assets/seed/catalog';
import type { ImageRef } from '../../../../content/model.ts';
import type { Money } from '../../../../storefront/money.ts';
import { MATERIALS, type Material, type MaterialId } from '../../../../storefront/materials.ts';
import type { ProductDetail } from '../../../../storefront/product-detail.ts';

export interface PieceCard {
  readonly handle: string;
  readonly title: string;
  readonly collection: string;
  readonly collectionSlug: string;
  readonly packshot: ImageRef | null;
  readonly room: ImageRef | null;
  /** Medusa's lowest variant price; null when Medusa did not answer. */
  readonly price: Money | null;
  /** The cloths, woods and stones it is offered in, in Medusa's option order. */
  readonly cloths: readonly MaterialId[];
  /** The one its photographs show. */
  readonly photographedIn: MaterialId | null;
  readonly dimensionsMm: SeedProduct['dimensionsMm'] | null;
  readonly designNote: string;
}

export interface ClothPage {
  readonly material: Material;
  /** Page number in the book, 1 to 10. */
  readonly page: number;
  /** Pieces in the catalog offered in it. */
  readonly pieceCount: number;
  /** The piece photographed in this cloth. */
  readonly answer: PieceCard;
}

const isMaterialId = (value: string): value is MaterialId => MATERIALS.some((m) => m.id === value);

export const collectionSlug = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * For each material, the first catalog piece whose photographs show it, among
 * pieces that have a packshot. Every one of the ten materials has one in the
 * pack (checked in model.test.ts).
 */
export function answeringHandles(seed: readonly SeedProduct[], hasPackshot: (slug: string) => boolean): Map<MaterialId, string> {
  const out = new Map<MaterialId, string>();
  for (const product of seed) {
    const first = product.materialOptions[0];
    if (first && isMaterialId(first) && !out.has(first) && hasPackshot(product.slug)) out.set(first, product.slug);
  }
  return out;
}

export const pieceCountFor = (seed: readonly SeedProduct[], material: MaterialId) => seed.filter((p) => p.materialOptions.includes(material)).length;

const pick = (gallery: readonly ImageRef[], view: 'packshot' | 'lifestyle', fallback: number): ImageRef | null => {
  const named = gallery.find((image) => (image.kind === 'bundled' ? image.key : image.url).includes(view));
  return named ?? gallery[fallback] ?? null;
};

/** A piece as Medusa and Payload serve it, with the seed for what the photograph shows. */
export function pieceFromDetail(detail: ProductDetail, seed: SeedProduct | undefined): PieceCard {
  const { content } = detail;
  const offered = detail.options.flatMap((option) => option.values.map((v) => v.value)).filter(isMaterialId);
  const first = seed?.materialOptions[0];
  const collection = content.collection || seed?.collection || '';
  return {
    handle: content.handle,
    title: content.title,
    collection,
    collectionSlug: collectionSlug(collection),
    packshot: pick(content.gallery, 'packshot', 0),
    room: pick(content.gallery, 'lifestyle', 1),
    price: detail.priceFrom,
    cloths: offered.length ? [...new Set(offered)] : (seed?.materialOptions.filter(isMaterialId) ?? []),
    photographedIn: first && isMaterialId(first) ? first : null,
    dimensionsMm: content.dimensionsMm ?? seed?.dimensionsMm ?? null,
    designNote: content.designNote || seed?.designNote || '',
  };
}

/**
 * The same piece from the seed alone, when Medusa did not answer at build
 * time. Price stays null: the screen says the price is unavailable rather
 * than show a seed number as if Medusa had sent it.
 */
export function pieceFromSeed(seed: SeedProduct, gallery: readonly ImageRef[]): PieceCard {
  const first = seed.materialOptions[0];
  return {
    handle: seed.slug,
    title: seed.title,
    collection: seed.collection,
    collectionSlug: collectionSlug(seed.collection),
    packshot: pick(gallery, 'packshot', 0),
    room: pick(gallery, 'lifestyle', 1),
    price: null,
    cloths: seed.materialOptions.filter(isMaterialId),
    photographedIn: first && isMaterialId(first) ? first : null,
    dimensionsMm: seed.dimensionsMm,
    designNote: seed.designNote,
  };
}

export const materialName = (id: MaterialId | null) => MATERIALS.find((m) => m.id === id)?.name ?? '';
