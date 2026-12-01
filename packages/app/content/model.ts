// The storefront's reading of Payload content: page and product documents in,
// typed sections out. Web and the app render the same sections, so this
// module decides what each surface shows and imports no React, no images and
// nothing from Payload (the REST JSON and the Local API return one shape).
import { bentoProblems, bentoSourceProblems, bentoSpecFromRows, isBentoSource, type BentoModuleSpec, type BentoRegisterId, type BentoSourceId } from '@acme/ui/bento/rules';
import { isImageKey, type ImageKey } from '@acme/assets/images/keys';

/** Where a section draws. The app never sees a web-only block. */
export type Surface = 'web' | 'app';

/** A photograph to draw: the copy the app bundles, or the CDN file. */
export type ImageRef = { readonly kind: 'bundled'; readonly key: ImageKey; readonly alt: string } | { readonly kind: 'remote'; readonly url: string; readonly alt: string };

export interface Link {
  readonly label: string;
  readonly href: string;
}

export interface ApprovedModel {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly scale: number;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly materialSlots: readonly string[];
}

/**
 * What fills a module. `editorial` draws the row; any other source is read
 * when the page is drawn (./bento-sources.ts). `position` is the showroom
 * room counted from 1; `product` is the chosen product's card, when the row
 * reads one.
 */
export interface BentoBinding {
  readonly source: BentoSourceId;
  readonly position: number | null;
  readonly product: ProductCard | null;
}

export interface BentoModuleView extends BentoModuleSpec {
  readonly title: string;
  /** For a bound module, the line shown while its source has nothing. */
  readonly body: string;
  readonly image: ImageRef | null;
  readonly binding: BentoBinding;
}

export interface ProductCard {
  readonly handle: string;
  readonly title: string;
  readonly collection: string;
  readonly image: ImageRef | null;
}

export type Hero =
  | { readonly impact: 'high' | 'medium'; readonly heading: string; readonly body: string; readonly image: ImageRef | null; readonly action: Link | null }
  | { readonly impact: 'low'; readonly heading: string; readonly body: string; readonly action: Link | null };

export type Section =
  | { readonly kind: 'bento'; readonly key: string; readonly register: BentoRegisterId; readonly heading: string; readonly modules: readonly BentoModuleView[] }
  | { readonly kind: 'content'; readonly key: string; readonly heading: string; readonly paragraphs: readonly string[] }
  | { readonly kind: 'media'; readonly key: string; readonly image: ImageRef; readonly caption: string }
  | { readonly kind: 'cta'; readonly key: string; readonly heading: string; readonly body: string; readonly action: Link }
  | { readonly kind: 'productRail'; readonly key: string; readonly heading: string; readonly products: readonly ProductCard[] }
  | { readonly kind: 'model'; readonly key: string; readonly heading: string; readonly model: ApprovedModel }
  /**
   * The home material filter (STORE-CONTRACT.md §6): materials a shopper
   * picks to narrow the page's product rail. `materials` empty means every
   * material the rail's pieces come in.
   */
  | { readonly kind: 'materialRail'; readonly key: string; readonly heading: string; readonly body: string; readonly materials: readonly { readonly key: string; readonly name: string; readonly swatch: ImageRef | null }[] };

export interface PageView {
  readonly title: string;
  readonly hero: Hero | null;
  readonly sections: readonly Section[];
}

/** One row of `products.materialMappings`: the model material a material option retextures, and the tile it uses. */
export interface MaterialMapping {
  readonly optionValue: string;
  readonly slot: string;
  readonly materialName: string;
  /** The seamless swatch tile on the CDN, or null while the material has none uploaded. */
  readonly swatchUrl: string | null;
  /** The same tile as the app draws it: the bundled copy when the seed carries one. */
  readonly swatch: ImageRef | null;
}

export interface ProductView {
  /** Payload product id. */
  readonly id: string;
  readonly handle: string;
  readonly title: string;
  readonly collection: string;
  readonly designNote: string;
  readonly care: string;
  readonly dimensionsMm: { readonly width: number; readonly depth: number; readonly height: number } | null;
  readonly gallery: readonly ImageRef[];
  /** `premium` marks a Studio+ finish (W9): open to preview and to buy, saved to a room only with Studio+. */
  readonly materials: readonly { readonly key: string; readonly name: string; readonly swatch: ImageRef | null; readonly premium: boolean }[];
  readonly model: ApprovedModel | null;
  readonly materialMappings: readonly MaterialMapping[];
  readonly arPlacement: 'floor' | 'wall';
  readonly sections: readonly Section[];
  /** Payload `leadTimeWeeks`: weeks from order to dispatch, null when the merchant has not set it (never guessed). */
  readonly leadTimeWeeks: number | null;
  /** Payload `deliveryClass`: two people carry it in, or parcel. */
  readonly deliveryClass: 'white-glove' | 'parcel';
}

type Doc = Record<string, unknown>;

const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const num = (value: unknown, fallback: number): number => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
const docs = (value: unknown): Doc[] => (Array.isArray(value) ? value.filter(isDoc) : []);
const idText = (value: unknown): string => (typeof value === 'number' || typeof value === 'string' ? String(value) : '');

function link(value: unknown): Link | null {
  if (!isDoc(value)) return null;
  const label = text(value.label).trim();
  const href = text(value.href).trim();
  // Store paths only. `//host` and `/\host` leave the site in a browser.
  return label && /^\/(?![/\\])/.test(href) ? { label, href } : null;
}

/** A Media record as a photograph, or null while it is only an id or has no bytes anywhere. */
export function imageRef(media: unknown): ImageRef | null {
  if (!isDoc(media)) return null;
  const alt = text(media.alt);
  if (isImageKey(media.starterAsset)) return { kind: 'bundled', key: media.starterAsset, alt };
  const url = text(media.url);
  return /^https:\/\//.test(url) ? { kind: 'remote', url, alt } : null;
}

const vector = (value: unknown, fallback: number): [number, number, number] => {
  const v = isDoc(value) ? value : {};
  return [num(v.x, fallback), num(v.y, fallback), num(v.z, fallback)];
};

/**
 * A 3D model the customer may see. Anything else is null: an id the read
 * rules left unpopulated, a model in review, or one whose file never reached
 * the CDN. The product page, the configurator and AR all ask this function.
 */
export function approvedModel(model: unknown): ApprovedModel | null {
  if (!isDoc(model) || model.status !== 'approved') return null;
  const url = text(model.url);
  if (!/^https:\/\//.test(url)) return null;
  return {
    id: idText(model.id),
    title: text(model.title),
    url,
    scale: num(model.scale, 1),
    position: vector(model.position, 0),
    rotation: vector(model.rotation, 0),
    materialSlots: docs(model.materialSlots).map((slot) => text(slot.name)).filter(Boolean),
  };
}

function bentoSection(block: Doc, key: string): Section | null {
  const rows = docs(block.modules);
  const specs = bentoSpecFromRows(rows);
  const register = text(block.register) as BentoRegisterId;
  // The CMS validated this on save; a document that still breaks the register
  // (an older version, a hand edit) is left out rather than drawn wrong.
  if (bentoProblems({ register, modules: specs }).length > 0 || bentoSourceProblems(rows).length > 0) return null;
  const modules = specs.map((spec, index) => {
    const row = rows[index]!;
    const source = isBentoSource(row.source) ? row.source : 'editorial';
    const binding: BentoBinding = {
      source,
      position: typeof row.sourcePosition === 'number' && Number.isInteger(row.sourcePosition) ? row.sourcePosition : null,
      product: source === 'product' ? productCard(row.product) : null,
    };
    return { ...spec, title: text(row.title), body: text(row.body), image: source === 'editorial' ? imageRef(row.image) : null, binding };
  });
  return { kind: 'bento', key, register, heading: text(block.heading), modules };
}

function productCard(product: unknown): ProductCard | null {
  if (!isDoc(product) || !text(product.handle)) return null;
  const first = docs(product.gallery)[0];
  return { handle: text(product.handle), title: text(product.title), collection: text(product.collection), image: imageRef(first?.image) };
}

function section(block: Doc, index: number): Section | null {
  const key = text(block.id) || `${text(block.blockType)}-${index}`;
  switch (block.blockType) {
    case 'bento':
      return bentoSection(block, key);
    case 'content': {
      const paragraphs = text(block.body).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
      return paragraphs.length > 0 ? { kind: 'content', key, heading: text(block.heading), paragraphs } : null;
    }
    case 'mediaBlock': {
      const image = imageRef(block.media);
      return image ? { kind: 'media', key, image, caption: text(block.caption) } : null;
    }
    case 'cta': {
      const action = link(block.action);
      return action ? { kind: 'cta', key, heading: text(block.heading), body: text(block.body), action } : null;
    }
    case 'productRail': {
      const products = (Array.isArray(block.products) ? block.products : []).map(productCard).filter((p): p is ProductCard => p !== null);
      return products.length > 0 ? { kind: 'productRail', key, heading: text(block.heading), products } : null;
    }
    case 'model': {
      const model = approvedModel(block.model);
      return model ? { kind: 'model', key, heading: text(block.heading), model } : null;
    }
    case 'materialRail': {
      const heading = text(block.heading);
      if (!heading) return null;
      // Unpopulated ids (depth too low) are dropped; an empty list means "all".
      const materials = (Array.isArray(block.materials) ? block.materials : []).filter(isDoc)
        .map((m) => ({ key: text(m.key), name: text(m.name), swatch: imageRef(m.swatch) }))
        .filter((m) => m.key && m.name);
      return { kind: 'materialRail', key, heading, body: text(block.body), materials };
    }
    default:
      // A block type this build has no renderer for.
      return null;
  }
}

/** Blocks the app cannot draw. Mirrors `custom.surfaces: 'web'` in packages/payload/src/blocks; none today. */
const WEB_ONLY_BLOCKS: ReadonlySet<string> = new Set<string>();

export function sections(layout: unknown, surface: Surface): Section[] {
  return docs(layout)
    .filter((block) => surface === 'web' || !WEB_ONLY_BLOCKS.has(text(block.blockType)))
    .map(section)
    .filter((s): s is Section => s !== null);
}

function hero(value: unknown): Hero | null {
  if (!isDoc(value)) return null;
  const heading = text(value.heading);
  if (value.impact === 'none' || !heading) return null;
  const body = text(value.body);
  const action = link(value.action);
  if (value.impact === 'low') return { impact: 'low', heading, body, action };
  return { impact: value.impact === 'medium' ? 'medium' : 'high', heading, body, image: imageRef(value.media), action };
}

/** A page for one surface, or null when the page is not meant for it. */
export function pageView(page: unknown, surface: Surface): PageView | null {
  if (!isDoc(page)) return null;
  const target = text(page.surface) || 'both';
  if (target !== 'both' && target !== surface) return null;
  return { title: text(page.title), hero: hero(page.hero), sections: sections(page.layout, surface) };
}

/**
 * The configurator's retexture table. A row whose material is still an id
 * (unpopulated) or has no slot is dropped; a material without an uploaded
 * swatch keeps its row with `swatchUrl: null`, and the model shows its own
 * texture for that slot.
 */
function materialMappings(value: unknown): MaterialMapping[] {
  return docs(value).flatMap((row) => {
    const material = isDoc(row.material) ? row.material : null;
    const optionValue = text(row.optionValue);
    const slot = text(row.slot);
    if (!material || !optionValue || !slot) return [];
    const media = isDoc(material.swatch) ? material.swatch : null;
    const url = text(media?.url);
    return [{ optionValue, slot, materialName: text(material.name), swatchUrl: /^https:\/\//.test(url) ? url : null, swatch: imageRef(media) }];
  });
}

export function productView(product: unknown, surface: Surface): ProductView | null {
  if (!isDoc(product) || !text(product.handle)) return null;
  const d = isDoc(product.dimensionsMm) ? product.dimensionsMm : null;
  const dimensionsMm = d && typeof d.width === 'number' && typeof d.depth === 'number' && typeof d.height === 'number' ? { width: d.width, depth: d.depth, height: d.height } : null;
  return {
    id: idText(product.id),
    handle: text(product.handle),
    title: text(product.title),
    collection: text(product.collection),
    designNote: text(product.designNote),
    care: text(product.care),
    dimensionsMm,
    gallery: docs(product.gallery).map((row) => imageRef(row.image)).filter((image): image is ImageRef => image !== null),
    materials: (Array.isArray(product.materials) ? product.materials : []).filter(isDoc).map((m) => ({ key: text(m.key), name: text(m.name), swatch: imageRef(m.swatch), premium: m.premium === true })).filter((m) => m.key && m.name),
    model: approvedModel(product.spatialModel),
    materialMappings: materialMappings(product.materialMappings),
    arPlacement: product.arPlacement === 'wall' ? 'wall' : 'floor',
    sections: sections(product.layout, surface),
    leadTimeWeeks: typeof product.leadTimeWeeks === 'number' && Number.isFinite(product.leadTimeWeeks) && product.leadTimeWeeks > 0 ? product.leadTimeWeeks : null,
    deliveryClass: product.deliveryClass === 'parcel' ? 'parcel' : 'white-glove',
  };
}
