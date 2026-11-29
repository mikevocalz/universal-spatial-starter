/**
 * The ten materials. Separate from catalog.ts so a client screen that only
 * needs the swatch list does not carry the 50-product seed.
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
