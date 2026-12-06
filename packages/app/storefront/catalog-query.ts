import type { CatalogOrder, CatalogSearchOrder } from '@acme/commerce/storefront/client';
import { commerceClient } from './bag';
import { fetchRankedPage } from './catalog-query-runtime';

type Filters = { query: string; categoryId: string; order: CatalogSearchOrder };

export async function fetchCatalogPage({ query, categoryId, order }: Filters, offset: number) {
  const client = await commerceClient();
  const category = categoryId ? { categoryId } : {};
  if (!query) {
    const browseOrder: CatalogOrder = order === 'relevance' ? 'newest' : order;
    return client.products.list({ ...category, order: browseOrder, offset });
  }
  return fetchRankedPage(query, categoryId, order, offset, () =>
    client.products.searchConfigured({ query, ...category, order, offset }),
  );
}
