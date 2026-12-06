import type { VariantView } from '../storefront/product-detail';

export type BaseColor = readonly [number, number, number];

// Vale's upholstery has a packed ivory fabric atlas with unrelated UV islands.
// Dye its existing weave in linear RGB, using the sage and ivory albedo samples.
export function authoredFinish(handle: string, slot: string, variant: VariantView | null): BaseColor | undefined {
  if (handle === 'vale-accent-chair' && slot === 'upholstery' && variant && Object.values(variant.options).includes('sage-wool')) {
    return [0.29, 0.43, 0.32];
  }
  return undefined;
}
