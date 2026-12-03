'use client';
import type { ReactNode } from 'react';
import { Link } from 'solito/link';
import { heroImage, productImage, swatchImage } from '@acme/assets/images';
import { FixedPhoto as Photo } from '@acme/ui/FixedPhoto';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { H1, H2, Main, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import type { Product } from '../../../storefront/catalog';
import { homeCopy } from '../../../storefront/copy/home';
import { productCopy } from '../../../storefront/copy/product';
import { MATERIALS, type MaterialId } from '../../../storefront/materials';
import { Price } from '../../../storefront/parts';
import { directionLinks, type DirectionLinks } from '../../../storefront/direction-links';
import { Masthead } from './index-parts';
import { type, wide } from './index-style';
import { LINK_TEXT } from '@acme/ui/control-look';

function MaterialTile({ id, selected, onSelect }: { id: MaterialId; selected: boolean; onSelect: () => void }) {
  const material = MATERIALS.find((m) => m.id === id);
  if (!material) return null;
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={material.name}
      onPress={onSelect}
      className={`w-28 shrink-0 snap-start gap-2 p-1 focus-visible:outline-2 focus-visible:outline-focus lg:w-auto lg:shrink lg:flex-1 ${selected ? 'bg-surface-raised' : 'hover:bg-surface-raised'}`}
    >
      <View className={`border-2 ${selected ? 'border-accent' : 'border-transparent'}`}>
        <Photo image={swatchImage(id)} alt="" className="aspect-square w-full bg-surface-sunken" sizes="(min-width: 64rem) 10vw, 112px" />
      </View>
      <Text className={`${type} px-1 pb-1 text-sm ${selected ? 'font-semibold' : ''}`}>{material.name}</Text>
    </Pressable>
  );
}

function IndexCard({ product, links, priority }: { product: Product; links: DirectionLinks; priority?: boolean }) {
  return (
    <Link href={links.product(product.slug)}>
      <View className="group w-full gap-3">
        <Photo image={productImage(product.slug, 'packshot')} alt={`${product.title}, ${productCopy.galleryPackshot}`} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 30vw, (min-width: 30rem) 45vw, 92vw" priority={priority} />
        <View className="gap-1">
          <Text className={`${wide} text-lg font-semibold leading-tight group-hover:underline`}>{product.title}</Text>
          <View className="flex-row items-baseline justify-between gap-3">
            <Text className={`${type} text-sm text-text-muted`}>{product.collection}</Text>
            <Price money={product.priceFrom} from className={`${type} text-base`} />
          </View>
        </View>
      </View>
    </Link>
  );
}

/** `products` comes from the server page, so the 50-product seed stays out of this bundle. */
export function IndexHome({ base, products, editorial }: { base: string; products: readonly Product[]; editorial: ReactNode }) {
  const links = directionLinks(base);
  const filter = useInstanceStore<{ material: MaterialId | null }>(() => ({ material: null }));
  const material = useStore(filter, (s) => s.material);
  const shown = material ? products.filter((p) => p.materials.some((m) => m.id === material)) : products;
  const name = MATERIALS.find((m) => m.id === material)?.name;
  return (
    <View className="min-h-screen w-full bg-bg">
      <Masthead links={links} />
      <Main className="w-full">
        <Photo image={heroImage('home-hero')} alt={homeCopy.heroImageAlt} className="aspect-[4/5] w-full bg-surface-sunken sm:aspect-[21/9]" sizes="100vw" priority />
        <Section aria-labelledby="index-materials" className="relative mx-4 -mt-16 gap-6 bg-surface-raised px-4 pb-6 pt-6 sm:-mt-20 md:mx-10 md:bg-bg md:px-8 md:pt-10">
          <View className="gap-4 md:flex-row md:items-end md:justify-between md:gap-12">
            <H1 id="index-materials" className={`${wide} my-0 max-w-[16ch] text-4xl font-bold leading-none md:text-7xl`}>{homeCopy.materialsHeading}</H1>
            <P className={`${type} my-0 max-w-content-narrow text-base leading-relaxed text-text-muted md:pb-2`}>{homeCopy.materialsBody}</P>
          </View>
          <View role="radiogroup" aria-labelledby="index-materials" className="-mx-1 snap-x flex-row gap-2 overflow-x-auto scroll-px-1 pb-2 pr-12 lg:overflow-visible lg:pr-0">
            {MATERIALS.map((m) => (
              <MaterialTile key={m.id} id={m.id} selected={material === m.id} onSelect={() => filter.setState({ material: material === m.id ? null : m.id })} />
            ))}
          </View>
        </Section>

        <Section aria-labelledby="index-lead" className="w-full gap-6 px-4 pb-16 md:px-10">
          <View className="flex-row flex-wrap items-baseline justify-between gap-3 border-t border-border pt-5">
            <H2 id="index-lead" aria-live="polite" className={`${wide} my-0 text-2xl font-semibold`}>
              {name ? `${homeCopy.materialsShowing} ${name.toLowerCase()}` : homeCopy.leadHeading}
            </H2>
            {material ? (
              <Pressable role="button" onPress={() => filter.setState({ material: null })} className="min-h-11 justify-center">
                <Text className={`${type} text-base ${LINK_TEXT}`}>{homeCopy.materialsClear}</Text>
              </Pressable>
            ) : null}
          </View>
          <View className="gap-y-10 sm:-mx-3 sm:flex-row sm:flex-wrap">
            {shown.map((product) => (
              <View key={product.slug} className="sm:w-1/2 sm:px-3 lg:w-1/3"><IndexCard product={product} links={links} /></View>
            ))}
          </View>
        </Section>

        {editorial}

        <Section aria-labelledby="index-service" className="w-full gap-6 px-4 pb-24 md:px-10">
          <Photo image={heroImage('showroom-hero')} alt={homeCopy.serviceImageAlt} className="aspect-[4/3] w-full bg-surface-sunken md:aspect-video" sizes="100vw" />
          <View className="gap-3 md:flex-row md:gap-12">
            <H2 id="index-service" className={`${wide} my-0 text-3xl font-bold md:basis-1/3`}>{homeCopy.serviceHeading}</H2>
            <P className={`${type} my-0 max-w-content-measure text-lg leading-relaxed text-text-muted md:basis-2/3`}>{homeCopy.serviceBody}</P>
          </View>
        </Section>
      </Main>
    </View>
  );
}
