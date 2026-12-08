import { fetchPageDocument, pageLoad, type Load } from '../../content/load.ts';
import type { ImageRef, PageView, Section, Surface } from '../../content/model.ts';
import type { Money } from '../../storefront/money.ts';
import { MATERIALS, type MaterialId } from '../../storefront/materials.ts';

export type HomeOffer = {
  readonly handle: string;
  readonly materialValues?: readonly string[];
  readonly photos?: Readonly<Record<string, ImageRef>>;
  readonly priceFrom?: Money | null;
};

export function availableHomeMaterials(offers: Iterable<HomeOffer>) {
  const knownValues = new Set(Array.from(offers).flatMap(({ materialValues }) => materialValues ?? []));
  return MATERIALS.filter(({ id }) => knownValues.has(id));
}

export function matchesHomeMaterial(offer: HomeOffer | undefined, material: MaterialId | null) {
  return material === null || offer?.materialValues?.includes(material) === true;
}

export interface HomeView {
  readonly page: PageView;
  readonly offers: ReadonlyMap<string, HomeOffer>;
  readonly incompleteFeaturedProducts: boolean;
}

type FindStoreProduct = (handle: string, embedded?: Record<string, unknown>) => Promise<HomeOffer | null>;

export function hasShowroomAction(page: PageView): boolean {
  const leadsToShowroom = (href?: string) => !!href && /^\/showroom(?:\/|[?#]|$)/.test(href);
  return leadsToShowroom(page.hero?.action?.href) || page.sections.some((section) =>
    (section.kind === 'cta' && leadsToShowroom(section.action.href)) ||
    (section.kind === 'bento' && section.modules.some((module) => leadsToShowroom(module.action?.href))),
  );
}

/** Keep Payload's lead selections, order, and copy; resolve publication against the Medusa storefront. */
export async function fetchHome(
  origin: string,
  surface: Surface,
  findStoreProduct: FindStoreProduct,
  fetcher: typeof fetch = fetch,
): Promise<Load<HomeView>> {
  // Home is public even when the same browser is also signed into Payload Admin.
  const raw = await fetchPageDocument(origin, 'home', (input, init) => fetcher(input, { ...init, credentials: 'omit' }));
  return homeFromDocument(raw, surface, findStoreProduct);
}

export async function homeFromDocument(raw: Load<Record<string, unknown>>, surface: Surface, findStoreProduct: FindStoreProduct): Promise<Load<HomeView>> {
  if (raw.state !== 'ready') return raw;
  const load = pageLoad(raw, surface);
  if (load.state !== 'ready') return load;
  const embedded = new Map<string, Record<string, unknown>>();
  for (const block of Array.isArray(raw.value.layout) ? raw.value.layout : []) {
    if (block?.blockType !== 'productRail' || !Array.isArray(block.products)) continue;
    for (const product of block.products) {
      if (product?._status === 'published' && Array.isArray(product.variants) && Array.isArray(product.options)) embedded.set(product.handle, product);
    }
  }
  const handles = new Set(load.value.sections.flatMap((section) =>
    section.kind === 'productRail' ? section.products.map((product) => product.handle) : [],
  ));
  const results = await Promise.allSettled([...handles].map(async (handle) => ({
    handle,
    product: await findStoreProduct(handle, embedded.get(handle)),
  })));
  const offers = new Map<string, HomeOffer>();
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value.product?.handle === result.value.handle) {
      offers.set(result.value.handle, result.value.product);
    }
  }
  const sections = load.value.sections.flatMap<Section>((section) => {
    if (section.kind !== 'productRail') return [section];
    const products = section.products.filter((product) => offers.has(product.handle));
    return products.length ? [{ ...section, products }] : [];
  });
  return {
    state: 'ready',
    value: { page: { ...load.value, sections }, offers, incompleteFeaturedProducts: results.some((result) => result.status === 'rejected') },
  };
}
