'use client';
import { Link } from 'solito/link';
import { productImage, swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { rovingTabIndex } from '@acme/ui/radio-group';
import { H1, H2, Main, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import type { Product } from '../../../storefront/catalog';
import { formatDimensions } from '../../../storefront/dimensions';
import { productCopy } from '../../../storefront/copy/product';
import type { Material } from '../../../storefront/materials';
import { useOnline } from '../../../storefront/online';
import { Price, directionLinks, radioKeyDown } from '../../../storefront/parts';
import { SwatchChip } from '../../../storefront/swatch-chip';
import { useProductChoice } from './choice';
import { Masthead, Notice, action, chosenBorder, type, wide } from './index-parts';

/** "Arc Modular Sofa in sage wool is in your bag. View bag", shown once Add to bag has run. */
function Added({ product, material, bag, className }: { product: Product; material: Material; bag: string; className: string }) {
  return (
    <View aria-live="polite" className={`flex-row flex-wrap items-center gap-x-3 ${className}`}>
      <Text className={`${type} text-base`}>{productCopy.added(product.title, material.name)}</Text>
      <Link href={bag}>
        <Text className={`${type} min-h-11 py-3 text-base font-semibold underline`}>{productCopy.viewBag}</Text>
      </Link>
    </View>
  );
}

export function IndexProduct({ product, base }: { product: Product; base: string }) {
  const links = directionLinks(base);
  const online = useOnline();
  const choice = useProductChoice(product);
  const shown = product.materials[0];
  const selected = product.materials.find((m) => m.id === choice.material);
  const checked = product.materials.findIndex((m) => m.id === choice.material);
  const select = (i: number) => {
    const next = product.materials[i];
    if (next) choice.select(next.id);
  };
  return (
    <View className="min-h-screen w-full bg-bg">
      <Masthead links={links} />
      <Main className="w-full gap-6 px-4 pb-16 pt-6 md:px-10 lg:flex-row lg:items-start lg:gap-10 lg:pb-24 lg:pt-8">
        <View className="lg:basis-7/12">
          <View className="relative">
            <Photo image={productImage(product.slug, 'packshot')} alt={`${product.title}, ${productCopy.galleryPackshot}`} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" priority />
            {selected ? (
              <View className="absolute -bottom-6 right-4 w-24 border-4 border-bg md:w-44">
                <SwatchChip id={selected.id} alt={selected.name} className="aspect-square w-full bg-surface-sunken" sizes="(min-width: 48rem) 176px, 96px" />
              </View>
            ) : null}
          </View>
          {selected && shown ? (
            <Text className={`${type} mt-8 max-w-content-measure pr-28 text-sm text-text-muted md:pr-48`}>
              {selected.id === shown.id ? productCopy.swatchShown(shown.name) : productCopy.swatchNote(selected.name, shown.name)}
            </Text>
          ) : null}
          <Photo image={productImage(product.slug, 'lifestyle')} alt={`${product.title}, ${productCopy.galleryLifestyle}`} className="mt-10 hidden aspect-[3/2] w-full bg-surface-sunken lg:flex" sizes="55vw" />
        </View>

        <Section aria-labelledby="index-title" className="gap-5 lg:sticky lg:top-6 lg:min-w-0 lg:flex-1">
          <View className="gap-3">
            <Text className={`${type} text-sm text-text-muted`}>{productCopy.collectionLabel}: {product.collection}</Text>
            <H1 id="index-title" className={`${wide} my-0 text-4xl font-bold leading-none md:text-5xl`}>{product.title}</H1>
            <Price money={product.priceFrom} from className={`${type} text-2xl font-medium`} />
          </View>
          {online ? null : <Notice text={productCopy.offline} />}

          <View className="gap-2">
            <View className="flex-row items-baseline justify-between">
              <H2 id="index-material-label" className={`${type} my-0 text-sm font-semibold`}>{productCopy.materialLabel}</H2>
              <Text className={`${type} text-sm text-text-muted`}>{productCopy.materialCount(product.materials.length)}</Text>
            </View>
            <View role="radiogroup" aria-labelledby="index-material-label" className="border-t border-border">
              {product.materials.map((m, i) => {
                const on = m.id === choice.material;
                return (
                  <Pressable
                    key={m.id}
                    role="radio"
                    aria-checked={on}
                    aria-label={m.name}
                    tabIndex={rovingTabIndex(i, checked)}
                    onPress={() => choice.select(m.id)}
                    onKeyDown={radioKeyDown(i, product.materials.length, select)}
                    className={`min-h-12 flex-row items-center gap-4 border-b border-border px-1 focus-visible:outline-2 focus-visible:outline-focus ${on ? 'bg-surface-raised' : 'hover:bg-surface-raised'}`}
                  >
                    <View className={`border-2 ${chosenBorder(on)}`}>
                      <Photo image={swatchImage(m.id)} alt="" className="h-9 w-9 bg-surface-sunken" sizes="36px" />
                    </View>
                    <Text className={`${type} flex-1 text-left text-base ${on ? 'font-semibold' : ''}`}>{m.name}</Text>
                    {on ? <Text className={`${type} pr-2 text-sm text-text-muted`}>{productCopy.materialSelected}</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="gap-3">
            {selected ? <Text className={`${type} text-base`}>{productCopy.madeToOrder(selected.name)}</Text> : null}
            {/* From lg the buy box holds the action; on compact the bar below does. */}
            <View className="hidden gap-3 lg:flex">
              <Pressable role="button" onPress={choice.addToBag} className={action}>
                <Text className="font-sans text-base font-semibold text-on-cta">{productCopy.addToBag}</Text>
              </Pressable>
              {choice.added && selected ? <Added product={product} material={selected} bag={links.bag} className="" /> : null}
            </View>
          </View>

          <View className="gap-3 border-t border-border pt-5">
            {[
              [productCopy.dimensionsLabel, formatDimensions(product.dimensionsMm)],
              [productCopy.viewInRoom, productCopy.viewInRoomNote],
              [productCopy.deliveryLabel, productCopy.deliveryBody],
            ].map(([label, value]) => (
              <View key={label} className="gap-1">
                <Text className={`${type} text-sm font-semibold`}>{label}</Text>
                <Text className={`${type} text-pretty text-base leading-relaxed text-text-muted`}>{value}</Text>
              </View>
            ))}
          </View>
          <P className={`${type} my-0 text-lg leading-relaxed`}>{product.designNote}</P>
          <Photo image={productImage(product.slug, 'lifestyle')} alt={`${product.title}, ${productCopy.galleryLifestyle}`} className="aspect-[3/2] w-full bg-surface-sunken lg:hidden" sizes="100vw" />
        </Section>
      </Main>

      {/* Compact buy bar, sticky to the viewport bottom: the chosen cloth, the price and the one action stay in view from the first screen, and it comes to rest at the end of the page. */}
      {selected ? (
        <View className="sticky bottom-0 z-10 w-full gap-2 border-t border-border bg-surface-raised px-4 pb-4 pt-3 lg:hidden">
          {choice.added ? <Added product={product} material={selected} bag={links.bag} className="" /> : null}
          <View className="flex-row items-center gap-3">
            <View className="w-11 border-2 border-bg">
              <Photo image={swatchImage(selected.id)} alt="" className="aspect-square w-full bg-surface-sunken" sizes="44px" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className={`${type} text-sm font-semibold`}>{selected.name}</Text>
              <Price money={product.priceFrom} from className={`${type} whitespace-nowrap text-base`} />
            </View>
            <Pressable role="button" onPress={choice.addToBag} className={action.replace('px-7', 'px-4')}>
              <Text className="font-sans text-base font-semibold text-on-cta">{productCopy.addToBag}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A product link that matches no piece: say so, and list the pieces that
 * exist as a catalogue index (packshot, name, price). Built only from parts
 * the product page already loads. It lives in this module so the not-found
 * boundary shares the product page's client chunk instead of a second copy
 * of the same parts (STORE-CONTRACT.md §7).
 */
export function IndexNotFound({ base, products }: { base: string; products: readonly Product[] }) {
  const links = directionLinks(base);
  return (
    <View className="min-h-screen w-full bg-bg">
      <Masthead links={links} />
      <Main className="w-full gap-10 px-4 pb-24 pt-10 md:px-10">
        <View className="max-w-content-measure gap-4">
          <H1 className={`${wide} my-0 text-4xl font-bold leading-none md:text-6xl`}>{productCopy.notFoundHeading}</H1>
          <P className={`${type} my-0 text-lg leading-relaxed text-text-muted`}>{productCopy.notFoundBody}</P>
          <Link href={links.home}>
            <Text className={`${type} min-h-11 py-3 text-base font-semibold underline`}>{productCopy.notFoundHome}</Text>
          </Link>
        </View>
        <View className="border-t border-border sm:flex-row sm:flex-wrap">
          {products.map((product) => (
            <View key={product.slug} className="border-b border-border sm:w-1/2 lg:w-1/3">
              <Link href={links.product(product.slug)}>
                <View className="flex-row items-center gap-4 py-4 pr-4">
                  <Photo image={productImage(product.slug, 'packshot')} alt="" className="aspect-[4/5] w-20 bg-surface-sunken" sizes="80px" />
                  <View className="min-w-0 flex-1 gap-1">
                    <Text className={`${wide} text-lg font-semibold leading-tight`}>{product.title}</Text>
                    <Text className={`${type} text-sm text-text-muted`}>{product.collection}</Text>
                    <Price money={product.priceFrom} from className={`${type} text-base`} />
                  </View>
                </View>
              </Link>
            </View>
          ))}
        </View>
      </Main>
    </View>
  );
}
