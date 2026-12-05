// The storefront seed, following the ecommerce template's src/endpoints/seed
// (templates/ecommerce at 9402c41): materials, photographs, the asset pack's
// 50 products and the home page. Idempotent: every record is looked up by its
// natural key first, so running it twice changes nothing.
//
// Products come from Medusa (Prompt 3, M1): Medusa's catalog seed creates
// them, the sync writes a draft document for each, and this seed attaches
// the copy, photographs, category, collection and dimensions by `handle`,
// then publishes. It fills only empty fields, so an editor's changes stay.
// `products: 'create'` writes the documents itself, for a Payload with no
// Medusa beside it (the tests, and a web-only local setup).
//
// Photographs are the asset pack's originals (docs/SOURCE_PROVENANCE.md). The
// 25 the app bundles carry `starterAsset`, so the storefront draws them before
// Bunny is configured; the other 44 products' photographs need Bunny to be
// seen at all, so `catalogPhotos: false` (the tests) leaves those products as
// drafts without a gallery.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Payload } from 'payload';
import { type ImageKey } from '@acme/assets/images/keys';
import { SEED_PRODUCTS, type SeedProduct } from '@acme/assets/seed/catalog';
import { homeCopy } from '@acme/app/storefront/copy/home';
import { notFoundCopy } from '@acme/app/copy/not-found';

const assets = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../assets');

/** The bundled renditions, by key, as tooling/build-starter-images.mjs names them. */
const BUNDLED_FILES: Record<ImageKey, string> = {
  'heroes/home-hero': 'images/heroes/home-hero-3072.webp',
  'heroes/collection-dining-hero': 'images/heroes/collection-dining-hero-3072.webp',
  'heroes/showroom-hero': 'images/heroes/showroom-hero-3072.webp',
  'products/arc-sofa-packshot': 'images/products/arc-sofa-packshot-928.webp',
  'products/arc-sofa-lifestyle': 'images/products/arc-sofa-lifestyle-1264.webp',
  'products/form-lounge-chair-packshot': 'images/products/form-lounge-chair-packshot-960.webp',
  'products/form-lounge-chair-lifestyle': 'images/products/form-lounge-chair-lifestyle-1280.webp',
  'products/solace-swivel-chair-packshot': 'images/products/solace-swivel-chair-packshot-928.webp',
  'products/solace-swivel-chair-lifestyle': 'images/products/solace-swivel-chair-lifestyle-1264.webp',
  'products/terra-dining-table-packshot': 'images/products/terra-dining-table-packshot-960.webp',
  'products/terra-dining-table-lifestyle': 'images/products/terra-dining-table-lifestyle-1264.webp',
  'products/drift-daybed-packshot': 'images/products/drift-daybed-packshot-928.webp',
  'products/drift-daybed-lifestyle': 'images/products/drift-daybed-lifestyle-1280.webp',
  'products/halo-floor-lamp-packshot': 'images/products/halo-floor-lamp-packshot-928.webp',
  'products/halo-floor-lamp-lifestyle': 'images/products/halo-floor-lamp-lifestyle-928.webp',
  'swatches/ivory-boucle': 'images/swatches/ivory-boucle-1024.webp',
  'swatches/oatmeal-linen': 'images/swatches/oatmeal-linen-1024.webp',
  'swatches/sage-wool': 'images/swatches/sage-wool-1024.webp',
  'swatches/charcoal-felt': 'images/swatches/charcoal-felt-1024.webp',
  'swatches/terracotta-velvet': 'images/swatches/terracotta-velvet-1024.webp',
  'swatches/cognac-leather': 'images/swatches/cognac-leather-1024.webp',
  'swatches/espresso-leather': 'images/swatches/espresso-leather-1024.webp',
  'swatches/natural-oak': 'images/swatches/natural-oak-1024.webp',
  'swatches/walnut': 'images/swatches/walnut-1024.webp',
  'swatches/travertine': 'images/swatches/travertine-1024.webp',
};

type Family = 'upholstery' | 'leather' | 'wood' | 'stone' | 'outdoor';

/** The ten swatch materials, plus teak and outdoor weave for the Terrace pieces (no tile yet). */
const MATERIAL_ROWS: readonly { key: string; name: string; family: Family }[] = [
  { key: 'ivory-boucle', name: 'Ivory bouclé', family: 'upholstery' },
  { key: 'oatmeal-linen', name: 'Oatmeal linen', family: 'upholstery' },
  { key: 'sage-wool', name: 'Sage wool', family: 'upholstery' },
  { key: 'charcoal-felt', name: 'Charcoal felt', family: 'upholstery' },
  { key: 'terracotta-velvet', name: 'Terracotta velvet', family: 'upholstery' },
  { key: 'cognac-leather', name: 'Cognac leather', family: 'leather' },
  { key: 'espresso-leather', name: 'Espresso leather', family: 'leather' },
  { key: 'natural-oak', name: 'Natural oak', family: 'wood' },
  { key: 'walnut', name: 'Walnut', family: 'wood' },
  { key: 'travertine', name: 'Travertine', family: 'stone' },
  { key: 'teak', name: 'Teak', family: 'outdoor' },
  { key: 'outdoor-weave', name: 'Outdoor weave', family: 'outdoor' },
];

const LEAD = new Set(['arc-sofa', 'form-lounge-chair', 'solace-swivel-chair', 'terra-dining-table', 'drift-daybed', 'halo-floor-lamp']);

export interface SeedOptions {
  /** Upload the 88 catalog photographs the app does not bundle. */
  catalogPhotos: boolean;
  /**
   * `attach` (default): fill the documents the Medusa sync created, and skip
   * a handle the sync has not written yet. `create`: also create missing ones.
   */
  products?: 'attach' | 'create';
  log?: (line: string) => void;
}

export interface SeedResult {
  media: number;
  materials: number;
  /** Product documents created (`products: 'create'` only). */
  products: number;
  /** Synced product documents this run filled in. */
  attached: number;
  /** Handles with no document yet: the Medusa sync has not reached them. */
  waiting: number;
  pages: number;
}

type Id = number | string;

export async function seedContent(payload: Payload, options: SeedOptions): Promise<SeedResult> {
  const log = options.log ?? (() => {});
  const created: SeedResult = { media: 0, materials: 0, products: 0, attached: 0, waiting: 0, pages: 0 };
  const mode = options.products ?? 'attach';

  async function findOne(collection: string, field: string, value: string): Promise<Record<string, unknown> | undefined> {
    const { docs } = await payload.find({ collection: collection as never, where: { [field]: { equals: value } }, limit: 1, depth: 0, draft: true, overrideAccess: true });
    return docs[0] as Record<string, unknown> | undefined;
  }

  /**
   * One Media record per photograph: a bundled one is matched on its key, a
   * catalog original on the alt text the seed wrote. A photograph used twice
   * (a product's gallery and a bento module) keeps its first alt text.
   */
  async function media(file: string, alt: string, starterAsset?: ImageKey): Promise<Id> {
    const existing = starterAsset ? await findOne('media', 'starterAsset', starterAsset) : await findOne('media', 'alt', alt);
    if (existing) return existing.id as Id;
    const data = readFileSync(path.join(assets, file));
    const name = path.basename(file);
    const doc = await payload.create({
      collection: 'media' as never,
      data: { alt, ...(starterAsset ? { starterAsset } : {}) } as never,
      file: { data, name, size: data.byteLength, mimetype: name.endsWith('.webp') ? 'image/webp' : 'image/jpeg' },
      overrideAccess: true,
    });
    created.media++;
    return (doc as { id: Id }).id;
  }

  const bundled = (key: ImageKey, alt: string) => media(BUNDLED_FILES[key], alt, key);

  const materialIds = new Map<string, Id>();
  for (const row of MATERIAL_ROWS) {
    const existing = await findOne('materials', 'key', row.key);
    if (existing) {
      materialIds.set(row.key, existing.id as Id);
      continue;
    }
    const swatchKey = `swatches/${row.key}` as ImageKey;
    const swatch = swatchKey in BUNDLED_FILES ? await bundled(swatchKey, `${row.name} swatch`) : undefined;
    const doc = await payload.create({ collection: 'materials' as never, data: { ...row, ...(swatch ? { swatch } : {}) } as never, overrideAccess: true });
    materialIds.set(row.key, (doc as { id: Id }).id);
    created.materials++;
  }

  // Bridge independently approved physical finishes without inventing a
  // material family, swatch, or relation to a legacy sample.
  const correctedKeys = new Set(SEED_PRODUCTS.flatMap((seed) => Object.values(seed.materialOptionOverrides ?? {})));
  for (const key of correctedKeys) {
    if (materialIds.has(key)) continue;
    const existing = await findOne('materials', 'key', key);
    if (existing) materialIds.set(key, existing.id as Id);
  }

  const productIds = new Map<string, Id>();
  async function product(seed: SeedProduct): Promise<void> {
    const existing = await findOne('products', 'handle', seed.slug);
    if (existing) productIds.set(seed.slug, existing.id as Id);
    if (!existing && mode === 'attach') {
      created.waiting++;
      return;
    }
    // Only an empty gallery gets photographs, so a second run uploads nothing.
    const galleryEmpty = !existing || !Array.isArray(existing.gallery) || existing.gallery.length === 0;
    const lead = LEAD.has(seed.slug);
    const gallery: { image: Id }[] = [];
    if (!galleryEmpty) {
      // Keeps what is there.
    } else if (lead) {
      gallery.push({ image: await bundled(`products/${seed.slug}-packshot` as ImageKey, `${seed.title} on a warm off-white backdrop`) });
      gallery.push({ image: await bundled(`products/${seed.slug}-lifestyle` as ImageKey, `${seed.title} in a room`) });
    } else if (options.catalogPhotos) {
      // Six originals are held back pending regeneration (docs/SOURCE_PROVENANCE.md);
      // those products get the one photograph that is in the repo.
      for (const [shot, alt] of [['packshot', `${seed.title} on a warm off-white backdrop`], ['lifestyle', `${seed.title} in a room`]] as const) {
        const file = `seed/media/products/${seed.slug}-${shot}.jpg`;
        if (existsSync(path.join(assets, file))) gallery.push({ image: await media(file, alt) });
      }
    }
    if (existing) {
      await attach(existing, seed, gallery);
      return;
    }
    const publish = gallery.length > 0;
    const doc = await payload.create({
      collection: 'products' as never,
      draft: !publish,
      data: {
        title: seed.title,
        handle: seed.slug,
        category: seed.category,
        collection: seed.collection,
        designNote: seed.designNote,
        dimensionsMm: seed.dimensionsMm,
        deliveryClass: seed.category === 'lighting' ? 'parcel' : 'white-glove',
        gallery,
        materials: seed.materialOptions.flatMap((key) => materialIds.get(seed.materialOptionOverrides?.[key] ?? key) ?? []),
        _status: publish ? 'published' : 'draft',
      } as never,
      overrideAccess: true,
    });
    productIds.set(seed.slug, (doc as { id: Id }).id);
    created.products++;
  }
  /** Fills the empty content fields of a synced document, and publishes it once it has photographs. */
  async function attach(doc: Record<string, unknown>, seed: SeedProduct, gallery: { image: Id }[]): Promise<void> {
    const empty = (value: unknown) => value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
    const dimensions = doc.dimensionsMm as Record<string, unknown> | null | undefined;
    const fill: Record<string, unknown> = {};
    if (empty(doc.category)) {
      fill.category = seed.category;
      // The first fill: the sync created the document with the default class.
      fill.deliveryClass = seed.category === 'lighting' ? 'parcel' : 'white-glove';
    }
    if (empty(doc.collection)) fill.collection = seed.collection;
    if (empty(doc.designNote)) fill.designNote = seed.designNote;
    if (!dimensions || empty(dimensions.width) || empty(dimensions.depth) || empty(dimensions.height)) fill.dimensionsMm = seed.dimensionsMm;
    if (empty(doc.materials)) {
      const materials = seed.materialOptions.flatMap((key) => materialIds.get(seed.materialOptionOverrides?.[key] ?? key) ?? []);
      // A corrected lighting finish may not exist in the CMS material library
      // yet. Leave the relationship empty instead of rewriting an empty array.
      if (materials.length > 0) fill.materials = materials;
    }
    if (gallery.length > 0) fill.gallery = gallery;
    const hasGallery = gallery.length > 0 || (Array.isArray(doc.gallery) && doc.gallery.length > 0);
    const publish = hasGallery && doc._status !== 'published';
    if (Object.keys(fill).length === 0 && !publish) return;
    await payload.update({
      collection: 'products' as never,
      id: doc.id as Id,
      draft: !hasGallery,
      data: { ...fill, ...(hasGallery ? { _status: 'published' } : {}) } as never,
      overrideAccess: true,
    });
    created.attached++;
  }

  for (const seed of SEED_PRODUCTS) await product(seed);

  // The home page's product rail needs the six lead products, so it waits
  // until the sync has written all of them.
  const leadsReady = [...LEAD].every((slug) => productIds.has(slug));
  if (leadsReady && !(await findOne('pages', 'slug', 'home'))) {
    const b1 = homeCopy.b1;
    const href = (slug: string) => `/products/${slug}`;
    await payload.create({
      collection: 'pages' as never,
      data: {
        title: 'Shop',
        slug: 'home',
        surface: 'both',
        _status: 'published',
        hero: {
          impact: 'high',
          heading: homeCopy.heroHeading,
          body: homeCopy.heroBody,
          media: await bundled('heroes/home-hero', homeCopy.heroImageAlt),
          action: { label: homeCopy.heroAction, href: href('arc-sofa') },
        },
        layout: [
          {
            blockType: 'bento',
            register: 'B1',
            heading: b1.heading,
            modules: [
              { moduleId: 'room', size: '7x2', dominant: true, title: b1.room.title, body: b1.room.body, image: await bundled('products/arc-sofa-lifestyle', b1.room.alt), action: { label: b1.room.action, href: href('arc-sofa') } },
              { moduleId: 'material', size: '5x1', title: b1.material.title, body: b1.material.body, image: await bundled('swatches/ivory-boucle', 'Ivory bouclé swatch'), action: { label: b1.material.action, href: href('solace-swivel-chair') } },
              { moduleId: 'daybed', size: '5x1', title: b1.daybed.title, body: b1.daybed.body, image: await bundled('products/drift-daybed-lifestyle', b1.daybed.alt), action: { label: b1.daybed.action, href: href('drift-daybed') } },
              { moduleId: 'walnut', size: '4x1', title: b1.walnut.title, body: b1.walnut.body, image: await bundled('products/form-lounge-chair-packshot', b1.walnut.alt), action: { label: b1.walnut.action, href: href('form-lounge-chair') } },
              { moduleId: 'dining', size: '8x1', title: b1.dining.title, body: b1.dining.body, image: await bundled('heroes/collection-dining-hero', b1.dining.alt), action: { label: b1.dining.action, href: href('terra-dining-table') } },
            ],
          },
          { blockType: 'productRail', heading: homeCopy.leadHeading, products: [...LEAD].flatMap((slug) => productIds.get(slug) ?? []) },
          { blockType: 'cta', heading: homeCopy.serviceHeading, body: homeCopy.serviceBody, action: { label: 'Visit the showroom', href: '/showroom' } },
        ],
      } as never,
      overrideAccess: true,
    });
    created.pages++;
  }

  // A Home page whose product rail lost its pieces (an editor removed a block
  // above it, so the stored relations point at the wrong row) gets the six
  // lead products back. Only an empty rail is filled; a curated one is kept.
  const home = leadsReady ? await findOne('pages', 'slug', 'home') : undefined;
  if (home && Array.isArray(home.layout)) {
    const layout = home.layout as Record<string, unknown>[];
    const rail = layout.find((block) => block.blockType === 'productRail');
    if (rail && (!Array.isArray(rail.products) || rail.products.length === 0)) {
      await payload.update({
        collection: 'pages' as never,
        id: home.id as Id,
        data: { layout: layout.map((block) => (block === rail ? { ...block, products: [...LEAD].flatMap((slug) => productIds.get(slug) ?? []) } : block)), _status: 'published' } as never,
        overrideAccess: true,
      });
      created.pages++;
    }
  }

  // The 404's words (apps/web app/not-found.tsx reads this page; copy/not-found.ts is its offline fallback).
  if (!(await findOne('pages', 'slug', 'not-found'))) {
    const second = notFoundCopy.secondary;
    await payload.create({
      collection: 'pages' as never,
      data: {
        title: notFoundCopy.title,
        slug: 'not-found',
        surface: 'both',
        _status: 'published',
        hero: { impact: 'low', heading: notFoundCopy.heading, body: notFoundCopy.body, action: { label: notFoundCopy.action.label, href: notFoundCopy.action.href } },
        layout: [{ blockType: 'cta', heading: second.heading, body: second.body, action: { label: second.label, href: second.href } }],
      } as never,
      overrideAccess: true,
    });
    created.pages++;
  }

  log(`seed: created ${created.media} photographs, ${created.materials} materials, ${created.products} products, ${created.pages} pages; filled ${created.attached} synced products; ${created.waiting} handles not synced from Medusa yet`);
  return created;
}
