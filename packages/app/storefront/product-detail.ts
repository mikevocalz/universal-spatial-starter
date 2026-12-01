// One product page from two systems (Prompt 3, section 1 and M5). Payload
// owns what the customer reads and sees: title, description, gallery, blocks
// and the labels of option values. Medusa owns what the customer pays and
// what is left: variants, prices and stock. `payload_product` arrives on the
// Medusa product through the read-only link and is null when the product has
// no published Payload document, or Payload did not answer
// (apps/medusa/src/modules/payload/service.ts `list`); the page then falls
// back to Medusa's own title, description and images.
import { readMaterialMappings, type MaterialMapping } from '@acme/commerce/storefront/spatial';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { imageRef, productView, type ImageRef, type ProductView, type Surface } from '../content/model.ts';
import type { Money } from './money.ts';
import { MATERIALS } from './materials.ts';
import { starterCatalogPhotos } from './starter-catalog-photos.ts';

export interface OptionValueView {
  /** The value as Medusa stores it, e.g. `ivory-boucle`. */
  readonly value: string;
  /** What the customer reads, e.g. "Ivory bouclé". */
  readonly label: string;
  readonly swatch: ImageRef | null;
}

export interface OptionView {
  readonly id: string;
  readonly title: string;
  /** Medusa's own title is "Material" (the seed's `MATERIAL_OPTION`); Payload may relabel it, e.g. "Upholstery". */
  readonly isMaterial: boolean;
  readonly values: readonly OptionValueView[];
}

export interface VariantView {
  readonly id: string;
  readonly title: string;
  /** Option id to value. */
  readonly options: Readonly<Record<string, string>>;
  /** The variant's Medusa option value ids (`optval_…`), which material mappings name. */
  readonly optionValueIds: readonly string[];
  /** Medusa's price for the region, or null when the variant has none there. */
  readonly price: Money | null;
  /** Units Medusa can sell; null when Medusa does not track the variant's stock. */
  readonly stock: number | null;
  readonly available: boolean;
}

export interface ProductDetail {
  readonly id: string;
  /** `payload` when a published Payload document supplied the content. */
  readonly contentSource: 'payload' | 'medusa';
  readonly content: ProductView;
  readonly options: readonly OptionView[];
  readonly variants: readonly VariantView[];
  /** The lowest variant price, for "From". */
  readonly priceFrom: Money | null;
  /** Payload's retexture table: which model material each Medusa option value changes (M6). */
  readonly materialMappings: readonly MaterialMapping[];
}

type Doc = Record<string, unknown>;
const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Medusa v2 amounts are in the currency's main unit (1250 is $1,250.00); Money is minor units (law 9). */
export function moneyFromMedusa(amount: unknown, currency: unknown): Money | null {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || text(currency).toLowerCase() !== 'usd') return null;
  return { amount: Math.round(amount * 100), currency: 'USD' };
}

function medusaOnlyContent(product: StoreProductWithContent): ProductView {
  const images = (product.images ?? []).map((image) => imageRef({ url: image.url, alt: product.title })).filter((image): image is ImageRef => image !== null);
  const thumbnail = images.length === 0 ? imageRef({ url: product.thumbnail ?? '', alt: product.title }) : null;
  const { width, length, height } = product;
  return {
    // No Payload document: no content id and no 3D slot mapping.
    id: '',
    handle: product.handle,
    title: product.title,
    collection: product.collection?.title ?? '',
    designNote: product.description ?? '',
    care: '',
    dimensionsMm: typeof width === 'number' && typeof length === 'number' && typeof height === 'number' ? { width, depth: length, height } : null,
    gallery: thumbnail ? [thumbnail] : images,
    materials: [],
    materialMappings: [],
    model: null,
    arPlacement: 'floor',
    sections: [],
    leadTimeWeeks: medusaLeadTime(product.metadata),
    deliveryClass: 'white-glove',
  };
}

/** Medusa product metadata `lead_time_weeks`, when a merchant set it there; null otherwise (never guessed). */
export function medusaLeadTime(metadata: unknown): number | null {
  const value = isDoc(metadata) ? metadata.lead_time_weeks : undefined;
  const weeks = typeof value === 'string' ? Number(value) : value;
  return typeof weeks === 'number' && Number.isFinite(weeks) && weeks > 0 ? weeks : null;
}

/** Payload's labels for option values: a material with the same key, else the synced option value. */
function valueLabels(doc: Doc | null): Map<string, { label: string; swatch: ImageRef | null }> {
  const labels = new Map<string, { label: string; swatch: ImageRef | null }>();
  if (!doc) return labels;
  for (const material of Array.isArray(doc.materials) ? doc.materials : []) {
    if (isDoc(material) && text(material.key) && text(material.name)) labels.set(text(material.key), { label: text(material.name), swatch: imageRef(material.swatch) });
  }
  return labels;
}

function optionTitles(doc: Doc | null): Map<string, string> {
  const titles = new Map<string, string>();
  for (const option of doc && Array.isArray(doc.options) ? doc.options : []) {
    if (isDoc(option) && text(option.medusaId) && text(option.title)) titles.set(text(option.medusaId), text(option.title));
  }
  return titles;
}

export function productDetail(product: StoreProductWithContent, surface: Surface): ProductDetail {
  const doc = isDoc(product.payload_product) ? product.payload_product : null;
  const fromPayload = doc ? productView(doc, surface) : null;
  const labels = valueLabels(doc);
  const titles = optionTitles(doc);

  const options: OptionView[] = (product.options ?? []).map((option) => ({
    id: option.id,
    title: titles.get(option.id) ?? option.title,
    isMaterial: option.title.trim().toLowerCase() === MATERIAL_PARAM,
    values: (option.values ?? []).map(({ value }) => {
      const authored = labels.get(value);
      const bundled = MATERIALS.find((material) => material.id === value);
      return {
        value,
        label: authored?.label ?? bundled?.name ?? value,
        swatch: authored?.swatch ?? (bundled ? imageRef({ starterAsset: `swatches/${bundled.id}` }) : null),
      };
    }),
  }));

  const variants: VariantView[] = (product.variants ?? []).map((variant) => {
    const tracked = variant.manage_inventory === true && variant.allow_backorder !== true;
    const stock = tracked ? Math.max(0, variant.inventory_quantity ?? 0) : null;
    const price = moneyFromMedusa(variant.calculated_price?.calculated_amount, variant.calculated_price?.currency_code);
    return {
      id: variant.id,
      title: variant.title ?? '',
      options: Object.fromEntries((variant.options ?? []).flatMap((o) => (o.option_id ? [[o.option_id, o.value]] : []))),
      optionValueIds: (variant.options ?? []).flatMap((o) => (o.id ? [o.id] : [])),
      price,
      stock,
      available: price !== null && (stock === null || stock > 0),
    };
  });

  const content = fromPayload
    ? { ...fromPayload, title: fromPayload.title || product.title, designNote: fromPayload.designNote || (product.description ?? ''), leadTimeWeeks: fromPayload.leadTimeWeeks ?? medusaLeadTime(product.metadata) }
    : medusaOnlyContent(product);
  const webFallback = surface === 'web' && content.gallery.length === 0 ? starterCatalogPhotos(product.handle, content.title) : [];

  const prices = variants.flatMap((v) => (v.price ? [v.price] : []));
  return {
    id: product.id,
    contentSource: fromPayload ? 'payload' : 'medusa',
    content: webFallback.length ? { ...content, gallery: webFallback } : content,
    options,
    variants,
    priceFrom: prices.length ? prices.reduce((low, p) => (p.amount < low.amount ? p : low)) : null,
    materialMappings: readMaterialMappings(doc),
  };
}

/** The variant matching every chosen option value, if one does. */
export function variantFor(detail: ProductDetail, chosen: Readonly<Record<string, string>>): VariantView | null {
  return detail.variants.find((v) => detail.options.every((o) => v.options[o.id] === chosen[o.id])) ?? null;
}

/** First choice on arrival: the first variant that can be bought, else the first one. */
export function defaultChoice(detail: ProductDetail): Record<string, string> {
  const variant = detail.variants.find((v) => v.available) ?? detail.variants[0];
  return variant ? { ...variant.options } : {};
}

/** The query parameter a product page's material choice lives in: `/products/arc-sofa?material=sage-wool`. */
export const MATERIAL_PARAM = 'material';

/** The product's Material option (Medusa's seed names it "Material", apps/medusa/src/scripts/seed-catalog.ts `MATERIAL_OPTION`). */
export function materialOption(detail: ProductDetail): OptionView | null {
  return detail.options.find((option) => option.isMaterial) ?? null;
}

/**
 * The choice a `?material=` value asks for: the first variant in that
 * material that can be bought, else the first in it. Null when the value is
 * not one of this product's materials, so a stale or hand-typed link falls
 * back to the default choice instead of an impossible one.
 */
export function choiceForMaterial(detail: ProductDetail, material: string | null | undefined): Record<string, string> | null {
  const option = materialOption(detail);
  if (!option || !material || !option.values.some(({ value }) => value === material)) return null;
  const variants = detail.variants.filter((variant) => variant.options[option.id] === material);
  const variant = variants.find((v) => v.available) ?? variants[0];
  return variant ? { ...variant.options } : { ...defaultChoice(detail), [option.id]: material };
}

/** The chosen variant as the 3D views match it against `materialMappings`. */
export function variantOptionsFor(variant: VariantView | null): { options: { id: string; value: string }[] } | null {
  if (!variant) return null;
  return { options: [...variant.optionValueIds.map((id) => ({ id, value: '' })), ...Object.values(variant.options).map((value) => ({ id: '', value }))] };
}
