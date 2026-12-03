'use client';
import { Link } from 'solito/link';
import { productImage, swatchImage } from '@acme/assets/images';
import { FixedPhoto as Photo } from '@acme/ui/FixedPhoto';
import { Pressable, Text, View } from '@acme/ui/tw';
import { useBagStore } from '../../../storefront/bag-store';
import { bagCopy } from '../../../storefront/copy/bag';
import { Price } from '../../../storefront/parts';
import { type DirectionLinks } from '../../../storefront/direction-links';
import { QuantityStepper } from '../../../storefront/QuantityStepper';
import type { BagQuote } from '../../../storefront/quote';
import { type, wide } from './index-style';

export function IndexBagLines({ lines, links }: { lines: BagQuote['lines']; links: DirectionLinks }) {
  const setQuantity = useBagStore((s) => s.setQuantity);
  const remove = useBagStore((s) => s.remove);
  return (
    <View className="border-t border-border">
      {lines.map((line) => (
        <View key={line.key} className="flex-row gap-4 border-b border-border py-5">
          <View className="relative w-24 self-start md:w-32">
            <Photo image={productImage(line.product.slug, 'packshot')} alt={line.product.title} className="aspect-[4/5] w-full bg-surface-sunken" sizes="128px" />
            <View className="absolute -bottom-2 -right-2 w-10 border-2 border-bg md:w-12">
              <Photo image={swatchImage(line.material.id)} alt="" className="aspect-square w-full" sizes="48px" />
            </View>
          </View>
          <View className="min-w-0 flex-1 gap-2">
            <View className="gap-1 md:flex-row md:items-baseline md:justify-between">
              <Link href={links.product(line.product.slug)}><Text className={`${wide} text-lg font-semibold`}>{line.product.title}</Text></Link>
              <Price money={line.total} className={`${type} text-lg font-medium`} />
            </View>
            <Text className={`${type} text-base text-text-muted`}>{bagCopy.materialLabel}: {line.material.name}</Text>
            <View className="flex-row flex-wrap items-center gap-4 pt-1">
              <QuantityStepper quantity={line.quantity} label={line.product.title} onChange={(q) => setQuantity(line.product.slug, line.material.id, q)} />
              <Pressable role="button" aria-label={`${bagCopy.remove}: ${line.product.title}`} onPress={() => remove(line.product.slug, line.material.id)} className="min-h-11 justify-center px-1">
                <Text className={`${type} text-base underline`}>{bagCopy.remove}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}
