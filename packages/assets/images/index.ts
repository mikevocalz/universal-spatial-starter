// The bundled starter photographs: enough for the storefront to look complete
// on first launch offline. The full catalog ships from Bunny through the W5
// Media collection; its originals are in ../seed/media and are never bundled.
// Every file has a row in docs/SOURCE_PROVENANCE.md.
import { IMAGES } from './manifest';
import type { ImageKey } from './keys';
import type { ImageAsset } from './types';

export type { ImageAsset, ImageKey };
export { IMAGE_KEYS, isImageKey } from './keys';

export type HeroKey = 'home-hero' | 'collection-dining-hero' | 'showroom-hero';
export type StarterProduct = 'arc-sofa' | 'form-lounge-chair' | 'solace-swivel-chair' | 'terra-dining-table' | 'drift-daybed' | 'halo-floor-lamp';
export type StarterSwatch =
  | 'ivory-boucle' | 'oatmeal-linen' | 'sage-wool' | 'charcoal-felt' | 'terracotta-velvet'
  | 'cognac-leather' | 'espresso-leather' | 'natural-oak' | 'walnut' | 'travertine';

/** 16:9 page heroes, from the pilot set. */
export const heroImage = (key: HeroKey): ImageAsset => IMAGES[`heroes/${key}`];

/** `packshot` is 4:5 on the warm seamless; `lifestyle` is the room scene (3:2, or 4:5 for the floor lamp). */
export const productImage = (slug: StarterProduct, view: 'packshot' | 'lifestyle'): ImageAsset => IMAGES[`products/${slug}-${view}`];

/** 1:1 material tiles. */
export const swatchImage = (material: StarterSwatch): ImageAsset => IMAGES[`swatches/${material}`];

/** The bundled photograph a Payload Media record names in `starterAsset`. */
export const imageByKey = (key: ImageKey): ImageAsset => IMAGES[key];
