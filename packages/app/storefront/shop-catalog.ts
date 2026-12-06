import type { CatalogFilters } from '@acme/commerce/storefront/client';
import type { Surface } from '../content/model';
import { contentOrigin } from '../content/origin';
import { publishedCategories, publishedProducts } from '../content/published-catalog';
import { commerceClient } from './bag';
import { commerceConfig } from './commerce-env';
import { catalogProductDetail, productDetail } from './product-detail';

export async function catalogPage(filters: CatalogFilters, surface: Surface) {
  if (commerceConfig().publishableKey) {
    const { products, nextOffset } = await (await commerceClient()).products.list(filters);
    return { products: products.map((product) => productDetail(product, surface)), nextOffset };
  }
  const { docs, nextOffset } = await publishedProducts(contentOrigin(), filters);
  return { products: docs.map((doc) => catalogProductDetail(doc, surface)).filter((product) => product !== null), nextOffset };
}

export async function catalogCategories() {
  return commerceConfig().publishableKey ? (await commerceClient()).products.categories() : publishedCategories(contentOrigin());
}
