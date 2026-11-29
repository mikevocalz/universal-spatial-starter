import type { SeedProduct } from '@acme/assets/seed/catalog';

/** "W 290 × D 130 × H 70 cm": centimetres, one decimal only when needed. */
export function formatDimensions({ width, depth, height }: SeedProduct['dimensionsMm']): string {
  const cm = (mm: number) => (mm % 10 === 0 ? String(mm / 10) : (mm / 10).toFixed(1));
  return `W ${cm(width)} × D ${cm(depth)} × H ${cm(height)} cm`;
}
