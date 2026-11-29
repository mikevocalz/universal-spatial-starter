'use client';
import { Link } from 'solito/link';
import { productImage, swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { Text, View } from '@acme/ui/tw';
import type { Product } from '../../../storefront/catalog';
import { withMaterialParam } from '../../../storefront/material-param';
import type { MaterialId } from '../../../storefront/materials';
import { Price, type DirectionLinks } from '../../../storefront/parts';
import { SwatchChip } from '../../../storefront/swatch-chip';
import { chosenBorder, mat, type, wide } from './index-parts';

/**
 * A catalogue card. Under the title, the piece's materials as one continuous
 * strip of real cloth, like the edge of a sample card, with the count beside
 * it: a caption, not a row of buttons (the whole card is the one link). With a
 * material chosen on home, that cloth's chip crosses the packshot's mat and the
 * link carries `?material=` to the product page.
 */
export function IndexCard({
  product,
  links,
  material,
  materialsLabel,
  materialCount,
  alt,
}: {
  product: Product;
  links: DirectionLinks;
  material?: MaterialId | null;
  materialsLabel: (names: readonly string[]) => string;
  materialCount: (n: number) => string;
  alt: string;
}) {
  const chosen = product.materials.find((m) => m.id === material);
  const href = chosen ? withMaterialParam(links.product(product.slug), chosen.id) : links.product(product.slug);
  return (
    <Link href={href}>
      <View className="group w-full gap-3">
        <View className={`relative ${mat}`}>
          <Photo image={productImage(product.slug, 'packshot')} alt={alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 30vw, (min-width: 30rem) 45vw, 92vw" />
          {chosen ? (
            <View className="absolute -bottom-3 right-3 w-16 border-4 border-bg">
              <SwatchChip id={chosen.id} alt="" className="aspect-square w-full bg-surface-sunken" sizes="64px" />
            </View>
          ) : null}
        </View>
        <View className="gap-2 pt-1">
          <Text className={`${wide} text-lg font-semibold leading-tight group-hover:underline`}>{product.title}</Text>
          <View className="flex-row items-baseline justify-between gap-3">
            <Text className={`${type} text-sm text-text-muted`}>{product.collection}</Text>
            <Price money={product.priceFrom} from className={`${type} text-base`} />
          </View>
          <View className="flex-row items-center gap-3">
            <View role="img" aria-label={materialsLabel(product.materials.map((m) => m.name))} className="flex-row">
              {product.materials.map((m) => (
                <View key={m.id} className={`border-b-2 pb-0.5 ${m.id === chosen?.id ? chosenBorder(true) : 'border-transparent'}`}>
                  <Photo image={swatchImage(m.id)} alt="" className="h-3 w-7 bg-surface-sunken" sizes="28px" />
                </View>
              ))}
            </View>
            <Text aria-hidden className={`${type} text-sm text-text-muted`}>{materialCount(product.materials.length)}</Text>
          </View>
        </View>
      </View>
    </Link>
  );
}
