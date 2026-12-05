import type { CatalogOrder, CatalogSearchOrder } from '@acme/commerce/storefront/client';
import { commerceClient } from './bag';
import { catalogKeys } from './catalog.keys';

type Filters = { query: string; categoryId: string; order: CatalogSearchOrder };

// Keep the query runtime out of the initial shell and do not persist search
// text or share an authenticated cache. Only public Store results use this cache.
const cache = () => import('@tanstack/query-core').then(({ QueryClient }) => new QueryClient());
let publicCache: ReturnType<typeof cache> | undefined;

export async function fetchCatalogPage({ query, categoryId, order }: Filters, offset: number) {
  const client = await commerceClient();
  const category = categoryId ? { categoryId } : {};
  if (!query) {
    const browseOrder: CatalogOrder = order === 'relevance' ? 'newest' : order;
    return client.products.list({ ...category, order: browseOrder, offset });
  }
  const queryClient = await (publicCache ??= cache().catch((error: unknown) => {
    publicCache = undefined;
    throw error;
  }));
  return queryClient.fetchQuery({
    queryKey: catalogKeys.search(query, categoryId, order, offset),
    queryFn: () => client.products.search({ query, ...category, order, offset }),
    // Recheck live price and visibility every time. Only dedupe concurrent requests.
    staleTime: 0,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  });
}
