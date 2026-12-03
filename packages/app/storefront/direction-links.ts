import type { Product } from './catalog.ts';

export interface DirectionLinks {
  home: string;
  bag: string;
  product: (slug: Product['slug']) => string;
}

export const directionLinks = (base: string): DirectionLinks => ({
  home: base,
  bag: `${base}/bag`,
  product: (slug) => `${base}/products/${slug}`,
});
