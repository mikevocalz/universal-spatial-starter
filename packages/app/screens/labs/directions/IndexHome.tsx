'use client';
import { useEffect, type ReactNode } from 'react';
import { heroImage, productImage, swatchImage } from '@acme/assets/images';
import type { ImageAsset } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { BentoGrid } from '@acme/ui/bento';
import { useInstanceStore, useStore } from '@acme/ui';
import { rovingTabIndex } from '@acme/ui/radio-group';
import { H1, H2, Main, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import type { Product } from '../../../storefront/catalog';
import { homeCopy } from '../../../storefront/copy/home';
import { productCopy } from '../../../storefront/copy/product';
import { currentMaterialParam, replaceMaterialParam, withMaterialParam } from '../../../storefront/material-param';
import { MATERIALS, type MaterialId } from '../../../storefront/materials';
import { useOnline } from '../../../storefront/online';
import { directionLinks, radioKeyDown, type DirectionLinks } from '../../../storefront/parts';
import { IndexCard } from './index-card';
import { Masthead, Notice, chosenBorder, mat, type, wide } from './index-parts';

function MaterialTile({
  id,
  selected,
  tabIndex,
  onSelect,
  onKeyDown,
}: {
  id: MaterialId;
  selected: boolean;
  tabIndex: 0 | -1;
  onSelect: () => void;
  onKeyDown: ReturnType<typeof radioKeyDown>;
}) {
  const material = MATERIALS.find((m) => m.id === id);
  if (!material) return null;
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={material.name}
      tabIndex={tabIndex}
      onPress={onSelect}
      onKeyDown={onKeyDown}
      // The name never wraps: on a phone a long name widens its tile past the 104pt photo; from lg the ten share the row
      // and the rail scrolls if a longer (translated) name needs more room. A ButtonText edge keeps each tile's shape in forced colours.
      className={`shrink-0 snap-start gap-2 p-1 focus-visible:outline-2 focus-visible:outline-focus forced-colors:border forced-colors:border-[color:ButtonText] lg:min-w-max lg:flex-1 lg:basis-0 ${selected ? 'bg-bg md:bg-surface-raised' : 'hover:bg-surface-raised'}`}
    >
      <View className={`border-2 ${chosenBorder(selected)}`}>
        <Photo image={swatchImage(id)} alt="" className="aspect-square w-26 bg-surface-sunken lg:w-full" sizes="(min-width: 64rem) 10vw, 104px" />
      </View>
      <Text className={`${type} whitespace-nowrap px-1 pb-1 text-left text-sm ${selected ? 'font-semibold underline decoration-2 underline-offset-4' : ''}`}>{material.name}</Text>
    </Pressable>
  );
}

/**
 * B1, the home's editorial bento (STORE-CONTRACT.md §5). Its dominant module
 * follows the material choice: a piece photographed in that material shows
 * its room; with no such photo, the material itself up close, unless the grid
 * above already shows it up close, when the collection room stays.
 */
function EditorialB1({ links, material, products, gridShowsUpClose }: { links: DirectionLinks; material: MaterialId | null; products: readonly Product[]; gridShowsUpClose: boolean }) {
  const b1 = homeCopy.b1;
  const caption = (title: string, body: string) => (
    <View className="gap-1 px-5 pt-4">
      <Text className={`${wide} text-lg font-semibold`}>{title}</Text>
      <Text className={`${type} text-pretty text-base leading-relaxed text-text-muted`}>{body}</Text>
    </View>
  );
  const photo = (image: ImageAsset, alt: string, ratio: string, sizes: string) => (
    <Photo image={image} alt={alt} className={`w-full bg-surface-sunken ${ratio}`} sizes={sizes} />
  );
  const chosen = MATERIALS.find((m) => m.id === material);
  const photographed = chosen ? products.find((p) => p.materials[0]?.id === chosen.id) : undefined;
  const madeIn = chosen ? products.find((p) => p.materials.some((m) => m.id === chosen.id)) : undefined;
  const dominantRatio = 'aspect-[3/2] md:aspect-auto md:flex-1';
  const dominantSizes = '(min-width: 48rem) 58vw, 100vw';
  let heading: string = b1.heading;
  let room: { action: { label: string; href: string }; content: ReactNode } = {
    action: { label: b1.room.action, href: links.product('arc-sofa') },
    content: (
      <>
        {photo(productImage('arc-sofa', 'lifestyle'), b1.room.alt, dominantRatio, dominantSizes)}
        {caption(b1.room.title, b1.room.body)}
      </>
    ),
  };
  if (chosen && photographed) {
    heading = b1.headingRoom(chosen.name);
    room = {
      action: { label: b1.seePiece(photographed.title), href: withMaterialParam(links.product(photographed.slug), chosen.id) },
      content: (
        <>
          {photo(productImage(photographed.slug, 'lifestyle'), b1.roomAlt(photographed.title, chosen.name), dominantRatio, dominantSizes)}
          {caption(photographed.title, photographed.designNote)}
        </>
      ),
    };
  } else if (chosen && madeIn && !gridShowsUpClose) {
    heading = b1.headingUpClose(chosen.name);
    room = {
      action: { label: b1.seePiece(madeIn.title), href: withMaterialParam(links.product(madeIn.slug), chosen.id) },
      content: (
        <>
          {photo(swatchImage(chosen.id), homeCopy.upCloseAlt(chosen.name), dominantRatio, dominantSizes)}
          {caption(chosen.name, b1.upCloseBody)}
        </>
      ),
    };
  }
  return (
    <Section aria-labelledby="index-b1" className="w-full gap-6 px-4 pb-16 md:px-10">
      <H2 id="index-b1" className={`${wide} my-0 border-t border-border pt-5 text-2xl font-semibold`}>{heading}</H2>
      <BentoGrid
        register="B1"
        aria-labelledby="index-b1"
        modules={[
          { id: 'room', dominant: true, span: { cols: 7, rows: 2 }, compactOrder: 1, ...room },
          {
            id: 'material',
            span: { cols: 5, rows: 1 },
            compactOrder: 2,
            action: { label: b1.material.action, href: links.product('solace-swivel-chair') },
            content: (
              <>
                {photo(swatchImage('ivory-boucle'), '', 'aspect-[3/1] md:aspect-auto md:min-h-24 md:flex-1', '(min-width: 48rem) 42vw, 100vw')}
                {caption(b1.material.title, b1.material.body)}
              </>
            ),
          },
          {
            id: 'daybed',
            span: { cols: 5, rows: 1 },
            compactOrder: 4,
            action: { label: b1.daybed.action, href: links.product('drift-daybed') },
            content: (
              <>
                {photo(productImage('drift-daybed', 'lifestyle'), b1.daybed.alt, 'aspect-[3/2] md:aspect-auto md:min-h-24 md:flex-1', '(min-width: 48rem) 42vw, 100vw')}
                {caption(b1.daybed.title, b1.daybed.body)}
              </>
            ),
          },
          {
            id: 'walnut',
            span: { cols: 4, rows: 1 },
            compactOrder: 3,
            action: { label: b1.walnut.action, href: links.product('form-lounge-chair') },
            content: (
              <>
                {photo(productImage('form-lounge-chair', 'lifestyle'), b1.walnut.alt, 'aspect-[3/2] md:aspect-auto md:min-h-40 md:flex-1', '(min-width: 48rem) 33vw, 100vw')}
                {caption(b1.walnut.title, b1.walnut.body)}
              </>
            ),
          },
          {
            id: 'dining',
            span: { cols: 8, rows: 1 },
            compactOrder: 5,
            action: { label: b1.dining.action, href: links.product('terra-dining-table') },
            content: (
              <>
                {photo(productImage('terra-dining-table', 'lifestyle'), b1.dining.alt, 'aspect-[3/2] md:aspect-auto md:min-h-40 md:flex-1', '(min-width: 48rem) 66vw, 100vw')}
                {caption(b1.dining.title, b1.dining.body)}
              </>
            ),
          },
        ]}
      />
    </Section>
  );
}

/** `products` comes from the server page, so the 50-product seed stays out of this bundle. */
export function IndexHome({ base, products }: { base: string; products: readonly Product[] }) {
  const links = directionLinks(base);
  const online = useOnline();
  const filter = useInstanceStore<{ material: MaterialId | null }>(() => ({ material: null }));
  const material = useStore(filter, (s) => s.material);
  useEffect(() => {
    const fromUrl = currentMaterialParam(MATERIALS.map((m) => m.id));
    if (!fromUrl) return;
    filter.setState({ material: fromUrl });
    // On a phone the rail scrolls sideways; bring the chosen tile into view (web only).
    requestAnimationFrame(() =>
      globalThis.document?.getElementById('index-rail')?.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }),
    );
  }, [filter]);
  const choose = (id: MaterialId | null) => {
    filter.setState({ material: id });
    replaceMaterialParam(id);
  };
  const shown = material ? products.filter((p) => p.materials.some((m) => m.id === material)) : products;
  const name = MATERIALS.find((m) => m.id === material)?.name;
  const checked = MATERIALS.findIndex((m) => m.id === material);
  const chosen = MATERIALS.find((m) => m.id === material);
  const upClose = Boolean(chosen) && shown.length < 3;
  return (
    <View className="min-h-screen w-full bg-bg">
      <Masthead links={links} />
      <Main className="w-full">
        {online ? null : (
          <View className="w-full px-4 py-3 md:px-10">
            <Notice text={homeCopy.offline} />
          </View>
        )}
        <Photo image={heroImage('home-hero')} alt={homeCopy.heroImageAlt} className="aspect-square w-full bg-surface-sunken sm:aspect-[21/9] lg:max-h-[45svh]" sizes="100vw" priority />
        {/* From lg the room is capped at 45% of the viewport height, so on a 1280 x 610 or 1536 x 730 laptop window the headline and the rail still start in the first screen (matrix.mjs warned). */}
        <Section
          aria-labelledby="index-materials"
          className="relative mx-4 -mt-16 gap-5 bg-surface-raised px-4 pb-6 pt-5 sm:-mt-20 lg:-mt-12 md:mx-10 md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-x-12 md:gap-y-6 md:bg-bg md:px-8 md:pt-10"
        >
          <H1 id="index-materials" className={`${wide} my-0 max-w-[16ch] text-4xl font-bold leading-none md:text-7xl`}>{homeCopy.materialsHeading}</H1>
          <P className={`${type} order-last my-0 max-w-content-narrow text-pretty text-base leading-relaxed text-text-muted md:order-none md:pb-2`}>{homeCopy.materialsBody}</P>
          <View id="index-rail" role="radiogroup" aria-labelledby="index-materials" className="-mx-1 w-full snap-x flex-row gap-2 overflow-x-auto scroll-px-1 pb-2 pr-12 lg:pr-0">
            {MATERIALS.map((m, i) => (
              <MaterialTile
                key={m.id}
                id={m.id}
                selected={material === m.id}
                tabIndex={rovingTabIndex(i, checked)}
                onSelect={() => choose(material === m.id ? null : m.id)}
                onKeyDown={radioKeyDown(i, MATERIALS.length, (next) => choose(MATERIALS[next]?.id ?? null))}
              />
            ))}
          </View>
        </Section>

        <Section aria-labelledby="index-lead" className="w-full gap-6 px-4 pb-16 pt-10 md:px-10">
          <View className="flex-row flex-wrap items-baseline justify-between gap-3 border-t border-border pt-5">
            <H2 id="index-lead" aria-live="polite" className={`${wide} my-0 text-2xl font-semibold`}>
              {name ? homeCopy.materialsShowing(shown.length, name) : homeCopy.leadHeading}
            </H2>
            {material ? (
              <Pressable role="button" onPress={() => choose(null)} className="min-h-11 justify-center">
                <Text className={`${type} text-base font-semibold underline`}>{homeCopy.materialsClear}</Text>
              </Pressable>
            ) : null}
          </View>
          <View className="gap-y-12 sm:-mx-3 sm:flex-row sm:flex-wrap">
            {shown.map((product) => (
              <View key={product.slug} className="sm:w-1/2 sm:px-3 lg:w-1/3">
                <IndexCard
                  product={product}
                  links={links}
                  material={material}
                  materialsLabel={homeCopy.cardMaterials}
                  materialCount={homeCopy.cardMaterialCount}
                  alt={`${product.title}, ${productCopy.galleryPackshot}`}
                />
              </View>
            ))}
            {chosen && upClose ? (
              // Fewer than three pieces match: the rest of the row is the material itself, at the card's height.
              <View className={`sm:w-1/2 sm:px-3 ${shown.length === 1 ? 'lg:w-2/3' : 'lg:w-1/3'}`}>
                <View className="w-full gap-3">
                  <View className={mat}>
                    <Photo
                      image={swatchImage(chosen.id)}
                      alt={homeCopy.upCloseAlt(chosen.name)}
                      className={`w-full bg-surface-sunken ${shown.length === 1 ? 'aspect-[4/5] lg:aspect-[8/5]' : 'aspect-[4/5]'}`}
                      sizes="(min-width: 64rem) 60vw, (min-width: 30rem) 45vw, 92vw"
                    />
                  </View>
                  <View className="gap-1 pt-1">
                    <Text className={`${wide} text-lg font-semibold leading-tight`}>{homeCopy.upClose(chosen.name)}</Text>
                    <Text className={`${type} text-sm text-text-muted`}>{homeCopy.upCloseBody(shown.length)}</Text>
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        </Section>

        <EditorialB1 links={links} material={material} products={products} gridShowsUpClose={upClose} />

        <Section aria-labelledby="index-service" className="w-full px-4 pb-24 md:px-10">
          {/* From lg the heading and body sit on the dining room's upper-left wall, on a translucent wash of the wall's own travertine, in ink measured against the photo's pixels (STORE-CONTRACT.md §8); below lg they ride a raised band across the photo's lower edge. */}
          <View className="relative w-full">
            <Photo image={heroImage('collection-dining-hero')} alt={homeCopy.serviceImageAlt} className="aspect-[4/3] w-full bg-surface-sunken sm:aspect-video" sizes="100vw" />
            <View className="relative mx-4 -mt-12 gap-3 bg-surface-raised p-5 lg:absolute lg:left-[13%] lg:top-[5%] lg:mx-0 lg:mt-0 lg:w-[26%] lg:bg-atelier-travertine/75 lg:p-5 forced-colors:bg-[Canvas] forced-colors:p-4">
              <H2 id="index-service" className={`${wide} my-0 text-3xl font-bold lg:text-atelier-ink`}>{homeCopy.serviceHeading}</H2>
              <P className={`${type} my-0 text-pretty text-lg leading-relaxed text-text-muted lg:text-base lg:text-atelier-ink`}>{homeCopy.serviceBody}</P>
            </View>
          </View>
        </Section>
      </Main>
    </View>
  );
}
