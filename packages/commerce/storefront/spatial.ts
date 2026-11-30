// The Medusa side of the 3D views (Prompt 3, M6). Medusa owns the variant a
// shopper picks; Payload owns which model material each option value
// retextures (`products.materialMappings`). This module joins the two so the
// configurator and AR placement can retexture from the selected variant
// without a reload, and holds the scale check that compares a model with the
// dimensions Medusa stores. It imports nothing, so Node, Metro, Next and the
// Payload admin all load it.

/** One `products.materialMappings` row as the storefront reads it. */
export interface MaterialMapping {
  /**
   * The Medusa option value id (`optval_…`) the row applies to. Rows written
   * before M6 hold the option value itself (`ivory-boucle`); both match.
   */
  readonly optionValue: string;
  /** The model material the row retextures. */
  readonly slot: string;
  /** The Payload material's key and name. */
  readonly materialKey: string;
  readonly materialName: string;
  /** The material's seamless tile on the CDN, or null while none is uploaded. */
  readonly swatchUrl: string | null;
}

/** What the configurator's scene takes per slot; `url: null` puts the model's own texture back. */
export interface SlotTexture {
  readonly slot: string;
  readonly url: string | null;
}

/** The parts of a Medusa variant this module reads (`*variants.options`). */
export interface VariantOptionsLike {
  readonly options?: readonly { readonly id?: string | null; readonly value?: string | null }[] | null;
}

type Doc = Record<string, unknown>;
const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * Reads `materialMappings` off a Payload product document (the
 * `payload_product` link at depth 2, or a direct Payload read). A row whose
 * material is unpopulated or that has no slot is dropped.
 */
export function readMaterialMappings(product: unknown): MaterialMapping[] {
  if (!isDoc(product) || !Array.isArray(product.materialMappings)) return [];
  return product.materialMappings.filter(isDoc).flatMap((row) => {
    const material = isDoc(row.material) ? row.material : null;
    const optionValue = text(row.optionValue);
    const slot = text(row.slot);
    if (!material || !optionValue || !slot) return [];
    const media = isDoc(material.swatch) ? material.swatch : null;
    const url = text(media?.url);
    return [{ optionValue, slot, materialKey: text(material.key), materialName: text(material.name), swatchUrl: /^https:\/\//.test(url) ? url : null }];
  });
}

/** The variant's option values, by Medusa id and by value, for matching mapping rows. */
function variantKeys(variant: VariantOptionsLike | null | undefined): Set<string> {
  const keys = new Set<string>();
  for (const option of variant?.options ?? []) {
    if (option.id) keys.add(option.id);
    if (option.value) keys.add(option.value);
  }
  return keys;
}

/** The mapping rows the selected variant turns on. */
export function mappingsForVariant<T extends Pick<MaterialMapping, 'optionValue'>>(mappings: readonly T[], variant: VariantOptionsLike | null | undefined): T[] {
  const keys = variantKeys(variant);
  return mappings.filter((row) => keys.has(row.optionValue));
}

/**
 * One entry per slot any mapping touches: the selected variant's tile, or
 * null for the model's own finish. The scene compares the list with the one
 * it applied last and retextures only on a change, so picking another fabric
 * swaps textures in place with no model reload.
 */
export function slotTexturesForVariant<T extends Pick<MaterialMapping, 'optionValue' | 'slot'>>(
  mappings: readonly T[],
  variant: VariantOptionsLike | null | undefined,
  tileUrl: (row: T) => string | null = (row) => (row as Partial<MaterialMapping>).swatchUrl ?? null,
): SlotTexture[] {
  const active = mappingsForVariant(mappings, variant);
  const slots = [...new Set(mappings.map((row) => row.slot))];
  return slots.map((slot) => {
    const row = active.find((r) => r.slot === slot);
    return { slot, url: row ? tileUrl(row) : null };
  });
}

/** Allowed gap between a model's bounding box and Medusa's dimensions: AR places furniture at true size. */
export const SCALE_TOLERANCE = 0.02;

export interface SizeMm {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

/** Medusa's dimension fields on a product or variant. ATELIER stores millimetres; `length` is front to back. */
export interface MedusaDimensions {
  readonly width?: number | null;
  readonly length?: number | null;
  readonly height?: number | null;
}

const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

/** Medusa's dimensions as width, depth and height, or null when any is missing. */
export function medusaSizeMm(dimensions: MedusaDimensions | null | undefined): SizeMm | null {
  if (!dimensions || !positive(dimensions.width) || !positive(dimensions.length) || !positive(dimensions.height)) return null;
  return { width: dimensions.width, depth: dimensions.length, height: dimensions.height };
}

export interface ScaleAxisResult {
  readonly axis: 'width' | 'depth' | 'height';
  readonly modelMm: number;
  readonly medusaMm: number;
  /** |model - medusa| / medusa. */
  readonly gap: number;
}

export type ScaleCheck =
  | { readonly state: 'no-dimensions' }
  | { readonly state: 'match'; readonly axes: readonly ScaleAxisResult[] }
  | { readonly state: 'mismatch'; readonly axes: readonly ScaleAxisResult[]; readonly problems: readonly ScaleAxisResult[] };

/**
 * The model's bounding box at its scale against the size Medusa holds, axis
 * by axis. A gap over {@link SCALE_TOLERANCE} on any axis is a mismatch.
 */
export function scaleCheck(boundsMm: SizeMm, scale: number, medusa: MedusaDimensions | null | undefined): ScaleCheck {
  const size = medusaSizeMm(medusa);
  if (!size) return { state: 'no-dimensions' };
  const axes = (['width', 'depth', 'height'] as const).map((axis) => {
    const modelMm = Math.round(boundsMm[axis] * scale);
    return { axis, modelMm, medusaMm: size[axis], gap: Math.abs(modelMm - size[axis]) / size[axis] };
  });
  const problems = axes.filter((a) => a.gap > SCALE_TOLERANCE);
  return problems.length === 0 ? { state: 'match', axes } : { state: 'mismatch', axes, problems };
}

/** The check in a merchant's words. */
export function describeScaleCheck(check: ScaleCheck): string {
  switch (check.state) {
    case 'no-dimensions':
      return 'Medusa has no width, length and height for this product, so the model cannot be checked. Add them in Medusa Admin.';
    case 'match':
      return `The model matches the dimensions in Medusa within ${SCALE_TOLERANCE * 100}%.`;
    case 'mismatch':
      return `Check the model's scale before approving: ${check.problems
        .map((p) => `${p.axis} is ${p.modelMm} mm in the model and ${p.medusaMm} mm in Medusa (${Math.round(p.gap * 1000) / 10}% apart)`)
        .join('; ')}.`;
  }
}
