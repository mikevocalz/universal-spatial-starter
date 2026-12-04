'use client';
import { useEffect } from 'react';
import { Link } from 'solito/link';
import { analytics } from '@acme/analytics/client';
import { productImage, swatchImage } from '@acme/assets/images';
import { FixedPhoto as Photo } from '@acme/ui/FixedPhoto';
import { H1, Main, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import type { Product } from '../../../storefront/catalog';
import { formatDimensions } from '../../../storefront/dimensions';
import { productCopy } from '../../../storefront/copy/product';
import { Price } from '../../../storefront/parts';
import { directionLinks } from '../../../storefront/direction-links';
import { useProductChoice } from './choice';
import { Masthead } from './index-parts';
import { action, type, wide } from './index-style';
import { LINK_TEXT } from '@acme/ui/control-look';

export function IndexProduct({ product, base }: { product: Product; base: string }) {
  const links = directionLinks(base);
  const choice = useProductChoice(product);
  const { slug, priceFrom } = product;
  useEffect(() => {
    analytics.capture('product_viewed', { product_slug: slug, price_from_minor: priceFrom.amount, currency: priceFrom.currency });
  }, [slug, priceFrom.amount, priceFrom.currency]);
  const selected = product.materials.find((m) => m.id === choice.material);
  return (
    <View className="min-h-screen w-full bg-bg">
      <Masthead links={links} />
      <Main className="w-full gap-10 px-4 pb-24 pt-8 md:px-10 lg:flex-row lg:items-start">
        <View className="lg:basis-7/12">
          <View className="relative">
          <Photo image={productImage(product.slug, 'packshot')} alt={`${product.title}, ${productCopy.galleryPackshot}`} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" priority />
          {selected ? (
            <View className="absolute -bottom-6 right-4 w-28 border-4 border-bg md:w-44">
              <Photo image={swatchImage(selected.id)} alt={selected.name} className="aspect-square w-full bg-surface-sunken" sizes="(min-width: 48rem) 176px, 112px" />
            </View>
          ) : null}
          </View>
          {selected ? <Text className={`${type} mt-9 max-w-content-measure text-sm text-text-muted`}>{productCopy.swatchNote(selected.name)}</Text> : null}
          <Photo image={productImage(product.slug, 'lifestyle')} alt={`${product.title}, ${productCopy.galleryLifestyle}`} className="mt-10 hidden aspect-[3/2] w-full bg-surface-sunken lg:flex" sizes="55vw" />
        </View>

        <Section aria-labelledby="index-title" className="gap-6 lg:sticky lg:top-6 lg:min-w-0 lg:flex-1">
          <Text className={`${type} text-sm text-text-muted`}>{productCopy.collectionLabel}: {product.collection}</Text>
          <H1 id="index-title" className={`${wide} my-0 text-4xl font-bold leading-none md:text-5xl`}>{product.title}</H1>
          <Price money={product.priceFrom} from className={`${type} text-2xl font-medium`} />
          <P className={`${type} my-0 text-lg leading-relaxed`}>{product.designNote}</P>

          <View role="radiogroup" aria-label={productCopy.materialLabel} className="border-t border-border">
            {product.materials.map((m) => {
              const on = m.id === choice.material;
              return (
                <Pressable
                  key={m.id}
                  role="radio"
                  aria-checked={on}
                  onPress={() => choice.select(m.id)}
                  className={`min-h-14 flex-row items-center gap-4 border-b border-border px-1 focus-visible:outline-2 focus-visible:outline-focus ${on ? 'bg-surface-raised' : 'hover:bg-surface-raised'}`}
                >
                  <Photo image={swatchImage(m.id)} alt="" className="h-10 w-10 bg-surface-sunken" sizes="40px" />
                  <Text className={`${type} flex-1 text-base ${on ? 'font-semibold' : ''}`}>{m.name}</Text>
                  {on ? <Text className={`${type} text-sm text-text-muted`}>{productCopy.materialSelected}</Text> : null}
                </Pressable>
              );
            })}
          </View>

          <View className="gap-3">
            <Pressable role="button" onPress={choice.addToBag} className={action}>
              <Text className="font-sans text-base font-semibold text-on-cta">{productCopy.addToBag}</Text>
            </Pressable>
            {choice.added ? (
              <View aria-live="polite" className="flex-row flex-wrap items-center gap-3">
                <Text className={`${type} text-base`}>{productCopy.added}</Text>
                <Link href={links.bag}><Text className={`${type} min-h-11 py-3 text-base ${LINK_TEXT}`}>{productCopy.viewBag}</Text></Link>
              </View>
            ) : null}
          </View>

          <View className="gap-4">
            {[
              [productCopy.viewInRoom, productCopy.viewInRoomNote],
              [productCopy.dimensionsLabel, formatDimensions(product.dimensionsMm)],
              [productCopy.deliveryLabel, productCopy.deliveryBody],
            ].map(([label, value]) => (
              <View key={label} className="gap-1">
                <Text className={`${type} text-sm font-semibold`}>{label}</Text>
                <Text className={`${type} text-base leading-relaxed text-text-muted`}>{value}</Text>
              </View>
            ))}
          </View>
          <Photo image={productImage(product.slug, 'lifestyle')} alt={`${product.title}, ${productCopy.galleryLifestyle}`} className="aspect-[3/2] w-full bg-surface-sunken lg:hidden" sizes="100vw" />
        </Section>
      </Main>
    </View>
  );
}
