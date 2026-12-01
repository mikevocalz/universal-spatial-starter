'use client';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { SharedElementSource } from '@acme/ui/motion-recipes';
import { Photo } from '@acme/ui/Photo';
import { StorefrontMediaMotion } from '../StorefrontMediaMotion';
import { Text, View } from '@acme/ui/tw';
import { photoSource } from '../../content/photo-source';
import { formatMoney } from '../../storefront/money';
import { productDetail } from '../../storefront/product-detail';

function CatalogCard({ product }: { product: StoreProductWithContent }) {
  const { content, priceFrom } = productDetail(product, Platform.OS === 'web' ? 'web' : 'app');
  const image = content.gallery[0];
  return (
    <View role="listitem" className={Platform.OS === 'web' ? "w-full min-w-0" : "w-full md:w-[47%] xl:w-[30%]"}>
      <Link href={`/products/${encodeURIComponent(product.handle)}`} aria-label={content.title} className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
        <View className="gap-2">
          {image ? (
            <SharedElementSource id={product.handle} className="w-full">
              <StorefrontMediaMotion mode="card">
                <Photo
                  image={photoSource(image)}
                  alt={image.alt}
                  className="aspect-[4/5] w-full bg-surface-sunken"
                  sizes="(min-width: 80rem) 30vw, (min-width: 36rem) 45vw, 95vw"
                />
              </StorefrontMediaMotion>
            </SharedElementSource>
          ) : (
            <View className="min-h-24 w-full items-center justify-center bg-surface-sunken md:aspect-[4/5]">
              <Text className="font-sans text-sm text-text-muted">No photo available</Text>
            </View>
          )}
          <Text className="font-display text-lg font-semibold text-text">{content.title}</Text>
          {priceFrom ? <Text className="font-sans text-base tabular-nums text-text-muted">From {formatMoney(priceFrom)}</Text> : null}
        </View>
      </Link>
    </View>
  );
}

/**
 * The product list. It is its own module because products arrive from the
 * catalog request after the page has painted: the photographs, the image
 * component and the product mapping load beside that request, not before it.
 */
export function CatalogGrid({ products }: { products: readonly StoreProductWithContent[] }) {
  return (
    <View role="list" aria-label="Furniture" className={Platform.OS === 'web' ? "grid grid-cols-1 gap-x-6 gap-y-10 min-[36rem]:grid-cols-2 xl:grid-cols-3" : "gap-8 md:flex-row md:flex-wrap"}>
      {products.map((product) => <CatalogCard key={product.id} product={product} />)}
    </View>
  );
}
