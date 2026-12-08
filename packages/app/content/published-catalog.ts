import type { CatalogFilters, CatalogOrder } from '@acme/commerce/storefront/client';

export const PAGE_SIZE = 12;
const SORT: Record<CatalogOrder, string> = { newest: '-createdAt,-id', 'name-asc': 'title,id', 'name-desc': '-title,id' };

async function publishedPage(origin: string, params: URLSearchParams, fetcher: typeof fetch) {
  params.set('draft', 'false');
  params.set('where[_status][equals]', 'published');
  const response = await fetcher(`${origin.replace(/\/$/, '')}/payload-api/products?${params}`, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
  const body = await response.json();
  if (!Array.isArray(body?.docs) || typeof body.hasNextPage !== 'boolean' || (body.hasNextPage && !body.docs.length)) {
    throw new Error('Invalid catalog response');
  }
  return body as { docs: Record<string, unknown>[]; hasNextPage: boolean; totalDocs?: number };
}

export async function publishedProducts(origin: string, { offset = 0, query, categoryId, collection, order = 'newest' }: CatalogFilters & { collection?: string | undefined }, fetcher = fetch) {
  const params = new URLSearchParams({ page: String(1 + Math.floor(offset / PAGE_SIZE)), limit: String(PAGE_SIZE), depth: '2', sort: SORT[order] });
  for (const field of ['handle', 'title', 'medusaId', 'gallery', 'options', 'variants', 'materials']) params.set(`select[${field}]`, 'true');
  if (collection) params.set('where[collection][equals]', collection);
  if (categoryId) params.set('where[category][equals]', categoryId);
  const term = query?.trim().slice(0, 120);
  if (term) {
    for (const [index, field] of ['title', 'handle', 'collection'].entries()) params.set(`where[or][${index}][${field}][like]`, term);
  }
  const { docs, hasNextPage, totalDocs } = await publishedPage(origin, params, fetcher);
  return { docs, ...(typeof totalDocs === 'number' ? { total: totalDocs } : {}), nextOffset: hasNextPage ? offset + PAGE_SIZE : null };
}

export async function publishedCategories(origin: string, fetcher = fetch, collection?: string) {
  const ids = new Set<string>();
  const params = new URLSearchParams({ limit: '100', depth: '0', sort: 'id', 'select[category]': 'true' });
  if (collection) params.set('where[collection][equals]', collection);
  for (let page = 1; ; page++) {
    params.set('page', String(page));
    const { docs, hasNextPage } = await publishedPage(origin, params, fetcher);
    for (const { category } of docs) if (typeof category === 'string' && category) ids.add(category);
    if (!hasNextPage) break;
  }
  return [...ids].sort().map((id) => ({ id, name: id.charAt(0).toUpperCase() + id.slice(1) }));
}

/** Resolve the published spelling so punctuation and capitalization survive pretty URLs. */
export async function publishedCollectionName(origin: string, slug: string, fetcher = fetch): Promise<string | null> {
  const params = new URLSearchParams({ limit: '100', depth: '0', sort: 'id', 'select[collection]': 'true', 'where[collection][exists]': 'true' });
  for (let page = 1; ; page++) {
    params.set('page', String(page));
    const { docs, hasNextPage } = await publishedPage(origin, params, fetcher);
    for (const { collection } of docs) {
      if (typeof collection === 'string' && collection.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === slug) return collection;
    }
    if (!hasNextPage) return null;
  }
}
