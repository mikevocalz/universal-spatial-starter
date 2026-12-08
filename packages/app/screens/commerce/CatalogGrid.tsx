'use client';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { Photo } from '@acme/ui/Photo';
import { StorefrontMediaMotion } from '../StorefrontMediaMotion';
import { Card } from '@acme/ui/Card';
import { SWATCH_CHIP } from '@acme/ui/control-look';
import { Text, View } from '@acme/ui/tw';
import { catalogCopy as catalogInterface } from '../../copy/catalog';
import type { CatalogInterface } from '../../copy/storefront-interface';
import { photoSource } from '../../content/photo-source';
import { formatMoney } from '../../storefront/money';
import type { ProductDetail } from '../../storefront/product-detail';
import { MATERIALS } from '../../storefront/materials';
import { swatchImage } from '@acme/assets/images';

function CatalogCard({ product, spacious, discovery, copy }: { product: ProductDetail; spacious: boolean; discovery: boolean; copy: CatalogInterface }) {
  const { content, priceFrom, variants } = product;
  // Material first: the cloths, leathers and woods a piece is sold in, as their swatch photographs, under its name.
  const values = new Set(variants.flatMap(({ options }) => Object.values(options)));
  const swatches = MATERIALS.filter(({ id }) => values.has(id));
  const image = content.gallery[0];
  return (
    <View role="listitem" className={Platform.OS === 'web' ? "w-full min-w-0" : discovery || spacious ? "w-full md:w-[47%]" : "w-[47%] md:w-[31%] xl:w-[23%]"}>
      <Link href={`/products/${encodeURIComponent(content.handle)}`} prefetch={false} aria-label={content.title} className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
        <View className="gap-2">
          {image ? (
            <StorefrontMediaMotion mode="card">
              <Photo
                image={photoSource(image)}
                alt={image.alt}
                className="aspect-[4/5] w-full bg-surface-sunken"
                sizes={spacious ? "(min-width: 48rem) 47vw, 95vw" : "(min-width: 80rem) 30vw, 47vw"}
              />
            </StorefrontMediaMotion>
          ) : (
            <Card padded={false} className="w-full min-h-24 items-center justify-center md:aspect-[4/5]">
              <Text className="font-sans text-sm text-text-muted">{copy.noPhoto}</Text>
            </Card>
          )}
          <Text className="font-display text-lg font-semibold text-text">{content.title}</Text>
          {priceFrom ? <Text className="font-sans text-base tabular-nums lining-nums text-text-muted">{copy.fromPrefix} {formatMoney(priceFrom)}</Text> : null}
          {swatches.length > 0 ? (
            <View accessibilityLabel={copy.materials(swatches.map(({ name }) => name))} className="flex-row flex-wrap items-center gap-1.5">
              {swatches.slice(0, 6).map(({ id }) => (
                <Photo key={id} rounded={false} image={swatchImage(id)} alt="" className={SWATCH_CHIP.dot} sizes="20px" />
              ))}
              {swatches.length > 6 ? <Text className="font-sans text-xs tabular-nums text-text-muted">{copy.moreMaterials(swatches.length - 6)}</Text> : null}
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
export function CatalogGrid({ products, spacious = false, discovery = false, copy = catalogInterface }: { copy?: CatalogInterface; products: readonly ProductDetail[]; spacious?: boolean; discovery?: boolean }) {
  const webGrid = discovery ? "grid grid-cols-2 gap-4 lg:grid-cols-4"
    : spacious ? "grid grid-cols-1 gap-x-6 gap-y-10 md:grid-cols-2"
    : "grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-6 md:grid-cols-3 xl:grid-cols-3";
  return (
    <View role="list" aria-label={copy.listLabel} className={Platform.OS === 'web' ? webGrid : "flex-row flex-wrap justify-between gap-y-8"}>
      {products.map((product) => <CatalogCard copy={copy} key={product.content.handle} product={product} spacious={spacious} discovery={discovery} />)}
    </View>
  );
}
