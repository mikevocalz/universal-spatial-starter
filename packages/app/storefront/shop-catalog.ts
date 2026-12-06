import type { CatalogFilters, CatalogSearchOrder } from '@acme/commerce/storefront/client';
import type { Surface } from '../content/model';
import { contentOrigin } from '../content/origin';
import { publishedCategories, publishedProducts } from '../content/published-catalog';
import { commerceClient } from './bag';
import { fetchCatalogPage } from './catalog-query';
import { commerceConfig } from './commerce-env';
import { catalogProductDetail, productDetail, type ProductDetail } from './product-detail';

type ShopCatalogFilters = Omit<CatalogFilters, 'order'> & { readonly order?: CatalogSearchOrder };

export async function catalogPage({ query = '', categoryId = '', order = 'newest', offset = 0 }: ShopCatalogFilters, surface: Surface): Promise<{ products: ProductDetail[]; nextOffset: number | null; total?: number | undefined; mode?: import('@acme/commerce/storefront/client').CatalogSearchMode | undefined }> {
  if (commerceConfig().publishableKey) {
    const { products, nextOffset, mode, total } = await fetchCatalogPage({ query, categoryId, order }, offset);
    return { products: products.map((product) => productDetail(product, surface)), nextOffset, mode, total };
  }
  // The CMS-only catalog has no Medusa credentials or ranked index. Keep it
  // explicitly separate from a configured Medusa search failure.
  const { docs, nextOffset, total } = await publishedProducts(contentOrigin(), {
    query, categoryId, order: order === 'relevance' ? 'newest' : order, offset,
  });
  return { products: docs.map((doc) => catalogProductDetail(doc, surface)).filter((product) => product !== null), nextOffset, total };
}

export async function catalogCategories() {
  return commerceConfig().publishableKey ? (await commerceClient()).products.categories() : publishedCategories(contentOrigin());
}
