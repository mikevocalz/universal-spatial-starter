'use client';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { Photo } from '@acme/ui/Photo';
import { StorefrontMediaMotion } from '../StorefrontMediaMotion';
import { Card } from '@acme/ui/Card';
import { SWATCH_CHIP } from '@acme/ui/control-look';
import { Text, View } from '@acme/ui/tw';
import { catalogCopy } from '../../copy/catalog';
import { photoSource } from '../../content/photo-source';
import { formatMoney } from '../../storefront/money';
import { productDetail } from '../../storefront/product-detail';
import { MATERIALS } from '../../storefront/materials';
import { swatchImage } from '@acme/assets/images';

function CatalogCard({ product }: { product: StoreProductWithContent }) {
  const { content, priceFrom, variants } = productDetail(product, Platform.OS === 'web' ? 'web' : 'app');
  // Material first: the cloths, leathers and woods a piece is sold in, as their swatch photographs, under its name.
  const values = new Set(variants.flatMap(({ options }) => Object.values(options)));
  const swatches = MATERIALS.filter(({ id }) => values.has(id));
  const image = content.gallery[0];
  return (
    <View role="listitem" className={Platform.OS === 'web' ? "w-full min-w-0" : "w-full md:w-[47%] xl:w-[30%]"}>
      <Link href={`/products/${encodeURIComponent(product.handle)}`} aria-label={content.title} className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
        <View className="gap-2">
          {image ? (
            <StorefrontMediaMotion mode="card">
              <Photo
                image={photoSource(image)}
                alt={image.alt}
                className="aspect-[4/5] w-full bg-surface-sunken"
                sizes="(min-width: 80rem) 30vw, (min-width: 36rem) 45vw, 95vw"
              />
            </StorefrontMediaMotion>
          ) : (
            <Card padded={false} className="w-full min-h-24 items-center justify-center md:aspect-[4/5]">
              <Text className="font-sans text-sm text-text-muted">{catalogCopy.noPhoto}</Text>
            </Card>
          )}
          <Text className="font-display text-lg font-semibold text-text">{content.title}</Text>
          {priceFrom ? <Text className="font-sans text-base tabular-nums lining-nums text-text-muted">{catalogCopy.fromPrefix} {formatMoney(priceFrom)}</Text> : null}
          {swatches.length > 0 ? (
            <View accessibilityLabel={catalogCopy.materials(swatches.map(({ name }) => name))} className="flex-row flex-wrap items-center gap-1.5">
              {swatches.slice(0, 6).map(({ id }) => (
                <Photo key={id} rounded={false} image={swatchImage(id)} alt="" className={SWATCH_CHIP.dot} sizes="20px" />
              ))}
              {swatches.length > 6 ? <Text className="font-sans text-xs tabular-nums text-text-muted">{catalogCopy.moreMaterials(swatches.length - 6)}</Text> : null}
            </View>
          ) : null}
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
    <View role="list" aria-label={catalogCopy.listLabel} className={Platform.OS === 'web' ? "grid grid-cols-1 gap-x-6 gap-y-10 min-[36rem]:grid-cols-2 xl:grid-cols-3" : "gap-8 md:flex-row md:flex-wrap"}>
      {products.map((product) => <CatalogCard key={product.id} product={product} />)}
    </View>
  );
}
