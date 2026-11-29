import { productBySlug, type Product } from './catalog.ts';
import { MATERIALS, type MaterialId } from './materials.ts';
import type { Money } from './money.ts';

/** What the client sends: which piece, which material, how many. Never a price. */
export interface BagLineInput {
  readonly slug: string;
  readonly material: string;
  readonly quantity: number;
}

export interface QuotedLine {
  readonly key: string;
  readonly product: Product;
  readonly material: (typeof MATERIALS)[number];
  readonly quantity: number;
  readonly unit: Money;
  readonly total: Money;
}

export interface BagQuote {
  readonly lines: readonly QuotedLine[];
  /** Pieces, not lines: two chairs on one line count as two. */
  readonly count: number;
  readonly subtotal: Money;
}

export const MAX_QUANTITY = 8;
export const lineKey = (slug: string, material: string) => `${slug}:${material}`;

/**
 * Prices a bag on the server (law 9). Unknown products or materials, and
 * quantities outside 1..MAX_QUANTITY, are dropped rather than trusted.
 * Delivery and tax are not computed here: both depend on the ZIP code and are
 * Medusa's (shipping options, Stripe Tax provider) at checkout.
 */
export function quoteBag(input: readonly BagLineInput[]): BagQuote {
  const merged = new Map<string, QuotedLine>();
  for (const { slug, material: materialId, quantity } of input) {
    const product = productBySlug(slug);
    const material = MATERIALS.find((m) => m.id === materialId);
    if (!product || !material || !product.materials.some((m) => m.id === material.id)) continue;
    if (!Number.isInteger(quantity) || quantity < 1) continue;
    const key = lineKey(product.slug, material.id);
    const qty = Math.min(MAX_QUANTITY, (merged.get(key)?.quantity ?? 0) + quantity);
    const unit = product.priceFrom;
    merged.set(key, { key, product, material, quantity: qty, unit, total: { amount: unit.amount * qty, currency: unit.currency } });
  }
  const lines = [...merged.values()];
  return {
    lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotal: { amount: lines.reduce((sum, l) => sum + l.total.amount, 0), currency: 'USD' },
  };
}

export type { MaterialId };
