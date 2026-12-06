import type { CatalogPage } from '@acme/commerce/storefront/client';
import { catalogKeys } from './catalog.keys.ts';

// Metro puts dynamic imports in the same production Hermes bundle. Match the
// web runtime's in-flight-only policy without pulling QueryClient into native.
const pending = new Map<string, Promise<CatalogPage>>();

export function fetchRankedPage(
  query: string, categoryId: string, order: string, offset: number, load: () => Promise<CatalogPage>,
) {
  const key = JSON.stringify(catalogKeys.search(query, categoryId, order, offset));
  const active = pending.get(key);
  if (active) return active;
  const next = load().finally(() => pending.delete(key));
  pending.set(key, next);
  return next;
}
