// The bundled photographs by key, without importing a single file, so Node
// code (the Payload Media collection and its seed) can name them. The
// manifest test below keeps this list equal to the keys of manifest.ts.
export const IMAGE_KEYS = [
  'heroes/home-hero',
  'heroes/collection-dining-hero',
  'heroes/showroom-hero',
  'products/arc-sofa-packshot',
  'products/arc-sofa-lifestyle',
  'products/form-lounge-chair-packshot',
  'products/form-lounge-chair-lifestyle',
  'products/solace-swivel-chair-packshot',
  'products/solace-swivel-chair-lifestyle',
  'products/terra-dining-table-packshot',
  'products/terra-dining-table-lifestyle',
  'products/drift-daybed-packshot',
  'products/drift-daybed-lifestyle',
  'products/halo-floor-lamp-packshot',
  'products/halo-floor-lamp-lifestyle',
  'swatches/ivory-boucle',
  'swatches/oatmeal-linen',
  'swatches/sage-wool',
  'swatches/charcoal-felt',
  'swatches/terracotta-velvet',
  'swatches/cognac-leather',
  'swatches/espresso-leather',
  'swatches/natural-oak',
  'swatches/walnut',
  'swatches/travertine',
] as const;

/** One bundled photograph's key, as `IMAGES` in manifest.ts spells it. */
export type ImageKey = (typeof IMAGE_KEYS)[number];

export function isImageKey(value: unknown): value is ImageKey {
  return typeof value === 'string' && (IMAGE_KEYS as readonly string[]).includes(value);
}
