// One product page from two systems (Prompt 3, section 1 and M5). Payload
// owns what the customer reads and sees: title, description, gallery, blocks
// and the labels of option values. Medusa owns what the customer pays and
// what is left: variants, prices and stock. `payload_product` arrives on the
// Medusa product through the read-only link and is null when the product has
// no published Payload document, or Payload did not answer
// (apps/medusa/src/modules/payload/service.ts `list`); the page then falls
// back to Medusa's own title, description and images.
import { atelierDemo } from './demo-mode.ts';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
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
  /** Variant-scoped Medusa images, when the Store API supplied them. */
  readonly images?: readonly ImageRef[];
}

export interface ProductDetail {
  readonly id: string;
  /** `payload` when a published Payload document supplied the content. */
  readonly contentSource: 'payload' | 'medusa';
  readonly catalogOnly?: boolean;
  readonly content: ProductView;
  readonly options: readonly OptionView[];
  readonly variants: readonly VariantView[];
  /** The lowest variant price, for "From". */
  readonly priceFrom: Money | null;
  /** Payload's retexture table: which model material each Medusa option value changes (M6). */
  readonly materialMappings: readonly MaterialMapping[];
  /** Authored Payload images retain their existing materialKey for the product page. */
  readonly galleryEntries?: readonly { materialKey: string | null; image: ImageRef }[];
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
  };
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

function withCatalogPhotography(content: ProductView, surface: Surface): ProductView {
  return surface === 'web' && content.gallery.length === 0
    ? { ...content, gallery: starterCatalogPhotos(content.handle, content.title) }
    : content;
}

/** Published catalog data for installations without a connected Medusa sales channel. */
export function catalogProductDetail(doc: Doc, surface: Surface, demoMode = atelierDemo): ProductDetail | null {
  const content = productView(doc, surface);
  if (!content) return null;
  const rows = (input: unknown): Doc[] => Array.isArray(input) ? input.filter(isDoc) : [];
  const seed = demoMode ? SEED_PRODUCTS.find((p) => p.slug === content.handle) : null;
  const demoPrice: Money | null = seed ? { amount: seed.priceFromUSDCents, currency: 'USD' } : null;
  const optionRows = rows(doc.options);
  const optionsById = new Map(optionRows.map((option) => [String(option.id), text(option.medusaId)]));
  const variants: VariantView[] = rows(doc.variants).filter((row) => text(row.medusaId)).map((row) => {
    const picks: Record<string, string> = {};
    const ids: string[] = [];
    for (const value of rows(row.optionValues)) {
      const parent = isDoc(value.option) ? value.option.id : value.option;
      const id = optionsById.get(String(parent));
      if (!id || !text(value.value)) continue;
      picks[id] = text(value.value);
      if (text(value.medusaId)) ids.push(text(value.medusaId));
    }
    return { id: text(row.medusaId), title: text(row.title), options: picks, optionValueIds: ids, price: demoPrice, stock: null, available: demoPrice !== null };
  });
  const labels = valueLabels(doc);
  const options = optionRows.map((row) => {
    const id = text(row.medusaId);
    const values = [...new Set(variants.map((variant) => variant.options[id]).filter((value): value is string => Boolean(value)))];
    return { id, title: text(row.title), values: values.map((value) => ({ value, label: labels.get(value)?.label ?? value, swatch: labels.get(value)?.swatch ?? null })) };
  }).filter((option) => option.values.length > 0);
  if (seed && demoPrice && variants.length === 0) {
    const finishes = seed.materialOptions;
    const values = finishes.map(value => ({ value, label: value.replaceAll('-', ' '), swatch: null }));
    options.push({ id: 'demo-finish', title: 'Finish', values });
    for (const finish of finishes) variants.push({
      id: 'demo:' + seed.slug + ':' + finish, title: finish, options: { 'demo-finish': finish },
      optionValueIds: [], price: demoPrice, stock: null, available: true,
    });
  }
  return {
    id: text(doc.medusaId), contentSource: 'payload', catalogOnly: demoPrice === null, content: withCatalogPhotography(content, surface), options, variants,
    priceFrom: demoPrice, materialMappings: readMaterialMappings(doc), galleryEntries: galleryEntries(doc),
  };
}

function galleryEntries(doc: Doc) {
  return (Array.isArray(doc.gallery) ? doc.gallery : []).flatMap((row) => {
    if (!isDoc(row)) return [];
    const image = imageRef(row.image);
    return image ? [{ materialKey: text(row.materialKey).trim() || null, image }] : [];
  });
}

export function productDetail(product: StoreProductWithContent, surface: Surface): ProductDetail {
  const doc = isDoc(product.payload_product) ? product.payload_product : null;
  const fromPayload = doc ? productView(doc, surface) : null;
  const labels = valueLabels(doc);
  const titles = optionTitles(doc);

  const options: OptionView[] = (product.options ?? []).map((option) => ({
    id: option.id,
    title: titles.get(option.id) ?? option.title,
    values: (option.values ?? []).map(({ value }) => {
      const authored = labels.get(value);
      const bundled = MATERIALS.find((material) => material.id === value);
      return {
        value,
        label: authored?.label ?? bundled?.name ?? (value === 'opal-glass' ? 'Opal glass' : value === 'unglazed-ceramic' ? 'Unglazed ceramic' : value),
        swatch: authored?.swatch ?? (bundled ? imageRef({ starterAsset: `swatches/${bundled.id}` }) : null),
      };
    }),
  }));

  const variants: VariantView[] = (product.variants ?? []).map((variant) => {
    const tracked = variant.manage_inventory === true && variant.allow_backorder !== true;
    const stock = tracked ? Math.max(0, variant.inventory_quantity ?? 0) : null;
    const price = moneyFromMedusa(variant.calculated_price?.calculated_amount, variant.calculated_price?.currency_code);
    const raw: unknown = variant;
    const images = isDoc(raw) && Array.isArray(raw.images)
      ? raw.images.flatMap((row) => isDoc(row) ? [imageRef({ url: row.url, alt: product.title + ' — ' + (variant.title ?? '') })].filter((image): image is ImageRef => image !== null) : [])
      : [];
    return {
      id: variant.id,
      title: variant.title ?? '',
      options: Object.fromEntries((variant.options ?? []).flatMap((o) => (o.option_id ? [[o.option_id, o.value]] : []))),
      optionValueIds: (variant.options ?? []).flatMap((o) => (o.id ? [o.id] : [])),
      price,
      stock,
      available: price !== null && (stock === null || stock > 0),
      ...(images.length ? { images } : {}),
    };
  });

  const content = fromPayload ? { ...fromPayload, title: fromPayload.title || product.title, designNote: fromPayload.designNote || (product.description ?? '') } : medusaOnlyContent(product);

  const prices = variants.flatMap((v) => (v.price ? [v.price] : []));
  return {
    id: product.id,
    contentSource: fromPayload ? 'payload' : 'medusa',
    content: withCatalogPhotography(content, surface),
    options,
    variants,
    priceFrom: prices.length ? prices.reduce((low, p) => (p.amount < low.amount ? p : low)) : null,
    materialMappings: readMaterialMappings(doc),
    ...(doc ? { galleryEntries: galleryEntries(doc) } : {}),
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

/** The chosen variant as the 3D views match it against `materialMappings`. */
export function variantOptionsFor(variant: VariantView | null): { options: { id: string; value: string }[] } | null {
  if (!variant) return null;
  return { options: [...variant.optionValueIds.map((id) => ({ id, value: '' })), ...Object.values(variant.options).map((value) => ({ id: '', value }))] };
}

/** The chosen material's photographs first, then untagged editorial imagery.
 * Never borrow a different material's tagged photo when a finish is missing.
 * The Medusa-only fallback uses variant-scoped media where the API supplied it.
 */
export function galleryForChoice(detail: ProductDetail, chosen: Readonly<Record<string, string>>): { images: readonly ImageRef[]; finishPhotoCount: number } {
  const variant = variantFor(detail, chosen);
  const values = new Set(variant ? Object.values(variant.options) : []);
  const entries = detail.galleryEntries ?? [];
  const tagged = entries.filter((entry) => entry.materialKey !== null);
  const matches = tagged.filter((entry) => entry.materialKey !== null && values.has(entry.materialKey));
  const shared = entries.filter((entry) => entry.materialKey === null).map((entry) => entry.image);
  if (matches.length) return { images: [...matches.map((entry) => entry.image), ...shared], finishPhotoCount: matches.length };
  if (variant?.images?.length) {
    const editorial = detail.contentSource === 'payload' ? (tagged.length ? shared : detail.content.gallery) : [];
    const unique = new Map<string, ImageRef>();
    const add = (image: ImageRef) => {
      const key = image.kind === 'bundled' ? 'bundled:' + image.key : image.url;
      if (!unique.has(key)) unique.set(key, image);
    };
    variant.images.forEach(add);
    const finishPhotoCount = unique.size;
    editorial.forEach(add);
    return { images: [...unique.values()], finishPhotoCount };
  }
  if (tagged.length) return { images: shared, finishPhotoCount: 0 };
  return { images: detail.content.gallery, finishPhotoCount: 0 };
}
