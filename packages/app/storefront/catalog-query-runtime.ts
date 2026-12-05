import type { CatalogPage } from '@acme/commerce/storefront/client';
import { catalogKeys } from './catalog.keys';

// A web-only runtime kept out of the initial shell. Never persist query text.
const cache = () => import('@tanstack/query-core').then(({ QueryClient }) => new QueryClient());
let publicCache: ReturnType<typeof cache> | undefined;

export async function fetchRankedPage(
  query: string, categoryId: string, order: string, offset: number, load: () => Promise<CatalogPage>,
) {
  const queryClient = await (publicCache ??= cache().catch((error: unknown) => {
    publicCache = undefined;
    throw error;
  }));
  return queryClient.fetchQuery({
    queryKey: catalogKeys.search(query, categoryId, order, offset),
    queryFn: load,
    // Recheck live price and visibility every time. Only dedupe concurrent requests.
    staleTime: 0,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  });
}
