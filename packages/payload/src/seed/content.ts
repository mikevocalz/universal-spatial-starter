// The storefront seed, following the ecommerce template's src/endpoints/seed
// (templates/ecommerce at 9402c41): materials, photographs, the asset pack's
// 50 products and the home page. Idempotent: every record is looked up by its
// natural key first, so running it twice changes nothing. The route pages
// for B4 to B7 are in ./route-bentos.ts.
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
import { collectionSeedCopy, type SeededCollection } from '@acme/app/storefront/copy/collections';
import { collectionHandle, collectionPageSlug } from '@acme/app/storefront/collection';
import { storefrontCopySeed } from '@acme/app/storefront/copy/storefront';
import { ROUTE_BENTO_PAGES, routePageData } from './route-bentos.ts';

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

/** Each collection landing's photograph: the bundled lifestyle shot or hero for that collection. Terrace has none bundled. */
const COLLECTION_PHOTOS: Partial<Record<SeededCollection, ImageKey>> = {
  'soft-forms': 'products/arc-sofa-lifestyle',
  'walnut-line': 'products/drift-daybed-lifestyle',
  'travertine-studio': 'products/terra-dining-table-lifestyle',
  'brass-lighting': 'products/halo-floor-lamp-lifestyle',
  'dining-collection': 'heroes/collection-dining-hero',
};

/**
 * The hero action the first home seed wrote: a label that names the Soft
 * Forms collection on a link to one sofa, from before the collection route
 * existed. A home page still holding exactly this is pointed at the route.
 */
const PREVIOUS_HERO_ACTION = { label: 'Shop the Soft Forms collection', href: '/products/arc-sofa' } as const;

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
  /** Existing pages this run repaired (the home hero action). */
  repaired: number;
}

type Id = number | string;

export async function seedContent(payload: Payload, options: SeedOptions): Promise<SeedResult> {
  const log = options.log ?? (() => {});
  const created: SeedResult = { media: 0, materials: 0, products: 0, attached: 0, waiting: 0, pages: 0, repaired: 0 };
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
        materials: seed.materialOptions.flatMap((key) => materialIds.get(key) ?? []),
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
    if (empty(doc.materials)) fill.materials = seed.materialOptions.flatMap((key) => materialIds.get(key) ?? []);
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
          action: { label: homeCopy.heroAction, href: '/collections/soft-forms' },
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
          // The home material filter (STORE-CONTRACT.md §6): empty materials
          // offers every material the product rail's pieces come in.
          { blockType: 'materialRail', heading: homeCopy.materialsHeading, body: homeCopy.materialsBody },
          { blockType: 'productRail', heading: homeCopy.leadHeading, products: [...LEAD].flatMap((slug) => productIds.get(slug) ?? []) },
          { blockType: 'cta', heading: homeCopy.serviceHeading, body: homeCopy.serviceBody, action: { label: 'Visit the showroom', href: '/showroom' } },
        ],
      } as never,
      overrideAccess: true,
    });
    created.pages++;
  }

  // A home page from the first seed still sends "Shop the Soft Forms
  // collection" to one sofa. Only that exact pair is changed; any other
  // action is the merchant's.
  const home = await findOne('pages', 'slug', 'home');
  const action = (home?.hero as { action?: { label?: unknown; href?: unknown } } | undefined)?.action;
  if (home && action?.label === PREVIOUS_HERO_ACTION.label && action.href === PREVIOUS_HERO_ACTION.href) {
    await payload.update({
      collection: 'pages' as never,
      id: home.id as Id,
      data: { hero: { ...(home.hero as Record<string, unknown>), action: { label: PREVIOUS_HERO_ACTION.label, href: '/collections/soft-forms' } }, _status: 'published' } as never,
      overrideAccess: true,
    });
    created.repaired++;
  }

  // One landing page per collection: the hero photograph, the designer note
  // (hero body) and, on Soft Forms, the B2 bento. Medusa owns which pieces are
  // in it; this page owns the words and photographs (packages/app/storefront/collection.ts).
  for (const title of [...new Set(SEED_PRODUCTS.map((p) => p.collection))]) {
    const handle = collectionHandle(title) as SeededCollection;
    const copy = collectionSeedCopy[handle];
    if (!copy || (await findOne('pages', 'slug', collectionPageSlug(handle)))) continue;
    const photo = COLLECTION_PHOTOS[handle];
    const media = photo && 'heroAlt' in copy ? await bundled(photo, copy.heroAlt) : undefined;
    const b2 = collectionSeedCopy.softFormsB2;
    const layout = handle === 'soft-forms'
      ? [{
          blockType: 'bento',
          register: 'B2',
          heading: b2.heading,
          modules: [
            { moduleId: 'room', size: '7x2', dominant: true, title: b2.room.title, body: b2.room.body, image: await bundled('products/arc-sofa-lifestyle', collectionSeedCopy['soft-forms'].heroAlt), action: { label: b2.room.action, href: '/products/arc-sofa' } },
            { moduleId: 'swivel', size: '5x1', title: b2.swivel.title, body: b2.swivel.body, image: await bundled('products/solace-swivel-chair-lifestyle', b2.swivel.alt), action: { label: b2.swivel.action, href: '/products/solace-swivel-chair' } },
            // Every module opens a different place (critic round 1, line 10): the cloth narrows this collection.
            { moduleId: 'cloth', size: '5x1', title: b2.cloth.title, body: b2.cloth.body, image: await bundled('swatches/ivory-boucle', 'Ivory bouclé swatch'), action: { label: b2.cloth.action, href: '/collections/soft-forms?material=ivory-boucle' } },
            { moduleId: 'sage', size: '12x1', title: b2.sage.title, body: b2.sage.body, image: await bundled('swatches/sage-wool', b2.sage.alt), action: { label: b2.sage.action, href: '/collections/soft-forms?material=sage-wool' } },
          ],
        }]
      : [{ blockType: 'cta', heading: homeCopy.serviceHeading, body: homeCopy.serviceBody, action: { label: 'Visit the showroom', href: '/showroom' } }];
    await payload.create({
      collection: 'pages' as never,
      data: {
        title: copy.title,
        slug: collectionPageSlug(handle),
        surface: 'both',
        _status: 'published',
        hero: media
          ? { impact: 'high', heading: copy.title, body: copy.note, media }
          : { impact: 'low', heading: copy.title, body: copy.note },
        layout,
      } as never,
      overrideAccess: true,
    });
    created.pages++;
  }

  // The storefront's words (R15): written when the global has never been
  // saved, so a merchant's edits survive a re-seed. Fields a later release
  // adds are filled from the seed and nothing else is touched.
  const words = (await payload.findGlobal({ slug: 'storefront-copy' as never, depth: 0, overrideAccess: true })) as Record<string, Record<string, unknown> | undefined>;
  const merged: Record<string, Record<string, string>> = {};
  let missing = 0;
  for (const [group, fields] of Object.entries(storefrontCopySeed)) {
    merged[group] = {};
    for (const [key, seed] of Object.entries(fields as Record<string, string>)) {
      const current = words[group]?.[key];
      if (typeof current === 'string' && current.trim() !== '') merged[group][key] = current;
      else {
        merged[group][key] = seed;
        missing++;
      }
    }
  }
  if (missing > 0) {
    await payload.updateGlobal({ slug: 'storefront-copy' as never, data: merged as never, overrideAccess: true, context: { disableRevalidate: true } });
    log(`seed: filled ${missing} storefront words`);
  }

  // B4 to B7: one page per route, each holding its bento. They need no
  // product, so they are written on the first run whatever the sync has done.
  for (const page of ROUTE_BENTO_PAGES) {
    if (await findOne('pages', 'slug', page.slug)) continue;
    await payload.create({ collection: 'pages' as never, data: (await routePageData(page, bundled)) as never, overrideAccess: true });
    created.pages++;
  }

  log(`seed: created ${created.media} photographs, ${created.materials} materials, ${created.products} products, ${created.pages} pages; repaired ${created.repaired} pages; filled ${created.attached} synced products; ${created.waiting} handles not synced from Medusa yet`);
  return created;
}
