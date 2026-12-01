import { fetchPage, type Load } from '../../content/load.ts';
import type { PageView, Section, Surface } from '../../content/model.ts';
import type { Money } from '../../storefront/money.ts';
import { MATERIALS, type MaterialId } from '../../storefront/materials.ts';
import { productDetail } from '../../storefront/product-detail.ts';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';

export type HomeOffer = {
  readonly handle: string;
  readonly materialValues?: readonly string[];
  readonly priceFrom?: Money | null;
  /** Medusa's lowest variant price in each material, keyed by material id (the "Price in <cloth>" label). */
  readonly priceByMaterial?: Readonly<Record<string, Money>>;
  /** The material its photographs show: the first material Medusa lists for it. */
  readonly photographedIn?: string | null;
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

type FindStoreProduct = (handle: string) => Promise<HomeOffer | null>;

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
  return resolveHome(await fetchPage(origin, 'home', surface, (input, init) => fetcher(input, { ...init, credentials: 'omit' })), findStoreProduct);
}

/**
 * The home page from a page read that already happened: the browser's REST
 * read above, or the web server's Local API read (apps/web/app/(shell)/page.tsx),
 * which puts the hero and prices in the server HTML.
 */
export async function resolveHome(load: Load<PageView>, findStoreProduct: FindStoreProduct): Promise<Load<HomeView>> {
  if (load.state !== 'ready') return load;
  const handles = new Set(load.value.sections.flatMap((section) =>
    section.kind === 'productRail' ? section.products.map((product) => product.handle) : [],
  ));
  const results = await Promise.allSettled([...handles].map(async (handle) => ({
    handle,
    product: await findStoreProduct(handle),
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

/** What Home needs from a Medusa product: the materials it comes in and its lowest price. */
export function homeOffer(product: StoreProductWithContent, surface: Surface): HomeOffer {
  const detail = productDetail(product, surface);
  const option = detail.options.find((o) => o.isMaterial) ?? detail.options.find((o) => o.values.some((v) => MATERIALS.some((m) => m.id === v.value)));
  const priceByMaterial: Record<string, Money> = {};
  if (option) {
    for (const variant of detail.variants) {
      const value = variant.options[option.id];
      const price = variant.price;
      if (!value || !price) continue;
      const low = priceByMaterial[value];
      if (!low || price.amount < low.amount) priceByMaterial[value] = price;
    }
  }
  return {
    handle: product.handle,
    materialValues: detail.variants.flatMap(({ options }) => Object.values(options)),
    priceFrom: detail.priceFrom,
    priceByMaterial,
    photographedIn: option?.values[0]?.value ?? null,
  };
}
