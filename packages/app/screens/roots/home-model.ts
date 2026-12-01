import { fetchPage, type Load } from '../../content/load.ts';
import type { PageView, Section, Surface } from '../../content/model.ts';

export interface HomeView {
  readonly page: PageView;
  readonly incompleteFeaturedProducts: boolean;
}

type FindStoreProduct = (handle: string) => Promise<{ readonly handle: string } | null>;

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
  const load = await fetchPage(origin, 'home', surface, (input, init) => fetcher(input, { ...init, credentials: 'omit' }));
  if (load.state !== 'ready') return load;
  const handles = new Set(load.value.sections.flatMap((section) =>
    section.kind === 'productRail' ? section.products.map((product) => product.handle) : [],
  ));
  const results = await Promise.allSettled([...handles].map(async (handle) => ({
    handle,
    product: await findStoreProduct(handle),
  })));
  const published = new Set(results.flatMap((result) =>
    result.status === 'fulfilled' && result.value.handle === result.value.product?.handle
      ? [result.value.handle] : [],
  ));
  const sections = load.value.sections.flatMap<Section>((section) => {
    if (section.kind !== 'productRail') return [section];
    const products = section.products.filter((product) => published.has(product.handle));
    return products.length ? [{ ...section, products }] : [];
  });
  return {
    state: 'ready',
    value: { page: { ...load.value, sections }, incompleteFeaturedProducts: results.some((result) => result.status === 'rejected') },
  };
}
