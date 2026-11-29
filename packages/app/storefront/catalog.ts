import { SEED_PRODUCTS, type SeedProduct } from '@acme/assets/seed/catalog';
import type { Money } from './money.ts';

/**
 * Read side of the catalog for the labs storefront. Today it reads the seed
 * (packages/assets/seed/products.json, the asset pack's 50 originals). Medusa
 * owns price, variants and stock (decisions, Prompt 3); when it lands this
 * module is the one seam that switches to the Medusa store API, and the
 * screens keep their props.
 */
export interface Material {
  readonly id: MaterialId;
  readonly name: string;
  readonly family: 'Upholstery' | 'Leather' | 'Wood' | 'Stone';
}

export const MATERIALS = [
  { id: 'ivory-boucle', name: 'Ivory bouclé', family: 'Upholstery' },
  { id: 'oatmeal-linen', name: 'Oatmeal linen', family: 'Upholstery' },
  { id: 'sage-wool', name: 'Sage wool', family: 'Upholstery' },
  { id: 'charcoal-felt', name: 'Charcoal felt', family: 'Upholstery' },
  { id: 'terracotta-velvet', name: 'Terracotta velvet', family: 'Upholstery' },
  { id: 'cognac-leather', name: 'Cognac leather', family: 'Leather' },
  { id: 'espresso-leather', name: 'Espresso leather', family: 'Leather' },
  { id: 'natural-oak', name: 'Natural oak', family: 'Wood' },
  { id: 'walnut', name: 'Walnut', family: 'Wood' },
  { id: 'travertine', name: 'Travertine', family: 'Stone' },
] as const;

export type MaterialId = (typeof MATERIALS)[number]['id'];

/** The six products with pilot photography and the bundled starter images. */
export const LEAD_SLUGS = ['arc-sofa', 'form-lounge-chair', 'solace-swivel-chair', 'terra-dining-table', 'drift-daybed', 'halo-floor-lamp'] as const;
export type LeadSlug = (typeof LEAD_SLUGS)[number];

export interface Product {
  readonly slug: LeadSlug;
  readonly title: string;
  readonly collection: string;
  readonly category: string;
  readonly designNote: string;
  readonly priceFrom: Money;
  readonly dimensionsMm: SeedProduct['dimensionsMm'];
  readonly materials: readonly Material[];
}

const isLead = (slug: string): slug is LeadSlug => (LEAD_SLUGS as readonly string[]).includes(slug);
const materialById = new Map<string, Material>(MATERIALS.map((m) => [m.id, m]));

function toProduct(seed: SeedProduct & { slug: LeadSlug }): Product {
  return {
    slug: seed.slug,
    title: seed.title,
    collection: seed.collection,
    category: seed.category,
    designNote: seed.designNote,
    priceFrom: { amount: seed.priceFromUSDCents, currency: 'USD' },
    dimensionsMm: seed.dimensionsMm,
    materials: seed.materialOptions.flatMap((id) => materialById.get(id) ?? []),
  };
}

export const LEAD_PRODUCTS: readonly Product[] = LEAD_SLUGS.map((slug) => {
  const seed = SEED_PRODUCTS.find((p) => p.slug === slug);
  if (!seed) throw new Error(`seed catalog has no ${slug}`);
  return toProduct({ ...seed, slug });
});

export function productBySlug(slug: string): Product | undefined {
  return isLead(slug) ? LEAD_PRODUCTS.find((p) => p.slug === slug) : undefined;
}

/** "W 290 × D 130 × H 70 cm": centimetres, one decimal only when needed. */
export function formatDimensions({ width, depth, height }: Product['dimensionsMm']): string {
  const cm = (mm: number) => (mm % 10 === 0 ? String(mm / 10) : (mm / 10).toFixed(1));
  return `W ${cm(width)} × D ${cm(depth)} × H ${cm(height)} cm`;
}
