'use client';

import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { useCallback, useEffect, useRef } from 'react';
import { SemanticSelect } from '@acme/ui/SemanticSelect';
import { SwatchCrossfade } from '@acme/ui/motion-recipes';
import type { ImageRef, ProductCard } from '../../content/model';
import { galleryForChoice } from '../../storefront/product-detail';
import { Button } from '@acme/ui/Button';
import { LinkButton } from '@acme/ui/LinkButton';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { StorefrontPage } from '../StorefrontPage';
import { contentOrigin } from '../../content/origin';
import { PageSections, SectionList } from '../../content/PageSections';
import { photoSource } from '../../content/photo-source';
import { swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { homeCopy } from '../../storefront/copy/home';
import { MATERIALS, type Material, type MaterialId } from '../../storefront/materials';
import { formatMoney } from '../../storefront/money';
import { LoadFailed } from '../../content/load-failed';
import { PageSkeleton } from '../../content/states';
import { useLoad } from '../../content/use-load';
import { HomeBentoMotion, HomeEditorialMotion, HomeMaterialMotion } from './HomeMotion';
import { availableHomeMaterials, fetchHome, matchesHomeMaterial, type HomeOffer, type HomeView } from './home-model';
import { LINK_TEXT } from '@acme/ui/control-look';


const display = 'font-display text-text';
const spec = 'font-sans text-text-muted';
const reading = 'font-sans text-text';
const textLink = 'min-h-11 justify-center';
const filled = 'rounded-control min-h-12 justify-center bg-cta px-5';
const MATERIAL_PARAM = 'material';
const isMaterialId = (value: string | null | undefined): value is MaterialId => MATERIALS.some(({ id }) => id === value);
const offeredOn = (n: number) => n === 1 ? 'Made up in 1 piece' : `${n} pieces`;
function Packshot({ image, alt, sizes, priority }: { image?: ImageRef | null; alt: string; sizes: string; priority?: boolean }) {
  return image ? <Photo image={photoSource(image)} alt={alt} className="h-full w-full bg-surface-sunken" sizes={sizes} priority={priority} /> : null;
}
function Price({ money }: { money: HomeOffer['priceFrom'] }) {
  return money ? <Text className="font-sans text-sm text-text-muted">{homeCopy.fromPrefix} {formatMoney(money)}</Text> : null;
}

const web = Platform.OS === 'web';

type Page = { material: Material; piece: ProductCard; offer: HomeOffer | undefined; offeredOn: number };
type HomeStore = ReturnType<typeof useInstanceStore<{ material: MaterialId | null; active: MaterialId | null }>>;

/**
 * For each material the featured pieces come in, the piece that answers it:
 * one photographed in that material when there is one, else the first
 * offered in it (its photograph then shows another cloth, and says so).
 */
function bookPages(home: HomeView, materials: readonly Material[], pieces: readonly ProductCard[]): Page[] {
  const used = new Map<string, number>();
  return materials.flatMap((material) => {
    const offered = pieces.filter((p) => home.offers.get(p.handle)?.materialValues?.includes(material.id));
    // Photographed in it first; otherwise the piece the book has shown least, so the rows do not all answer with one sofa.
    const piece = offered.find((p) => home.offers.get(p.handle)?.photos?.[material.id])
      ?? [...offered].sort((a, b) => (used.get(a.handle) ?? 0) - (used.get(b.handle) ?? 0))[0];
    if (!piece) return [];
    used.set(piece.handle, (used.get(piece.handle) ?? 0) + 1);
    return [{ material, piece, offer: home.offers.get(piece.handle), offeredOn: offered.length }];
  });
}

const productHref = (handle: string, material: MaterialId | null) => `/products/${encodeURIComponent(handle)}${material ? `?${MATERIAL_PARAM}=${material}` : ''}`;

/** `?material=` on web, read after hydration and written with replaceState. */
function useUrlMaterial(store: HomeStore, valid: string) {
  useEffect(() => {
    if (!web) return;
    const value = new URLSearchParams(window.location.search).get(MATERIAL_PARAM);
    if (isMaterialId(value) && valid.split(',').includes(value)) store.setState({ material: value, active: value });
  }, [store, valid]);
}

function writeUrl(material: MaterialId | null) {
  if (!web) return;
  const url = new URL(window.location.href);
  if (material) url.searchParams.set(MATERIAL_PARAM, material);
  else url.searchParams.delete(MATERIAL_PARAM);
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

/**
 * The cover. Ground: the chosen cloth, out to the window's left edge (it is a
 * 1024 px photograph, so it fills at most 58% of a wide window and stays
 * sharp). Float: the piece made in it, crossing the seam between the cloth
 * and the page. Subject: the card with the Payload hero words, the cloth's
 * name at poster size and its price. The index tabs choose the cloth.
 */
function Cover({ home, pages, store }: { home: HomeView; pages: readonly Page[]; store: HomeStore }) {
  const copy = homeCopy;
  const chosen = useStore(store, (s) => s.material);
  const page = pages.find((p) => p.material.id === chosen) ?? pages.find((p) => p.material.id === 'walnut') ?? pages.find((p) => p.material.id === 'cognac-leather') ?? pages[0];
  const hero = home.page.hero;
  if (!page) return null;
  const choose = (id: MaterialId) => {
    store.setState({ material: id, active: id });
    writeUrl(id);
  };
  const price = page.offer?.priceFrom ?? null;
  const clothOptions = pages.map((p) => ({
    value: p.material.id,
    label: p.material.name,
    preview: <Photo image={swatchImage(p.material.id)} alt="" className="h-full w-full" sizes="36px" />,
  }));
  return (
    <Section aria-labelledby="home-title" className="relative w-full md:min-h-[44rem] md:flex-row">
      <View className="relative w-full md:w-7/12">
        <HomeEditorialMotion className="aspect-square w-full bg-surface-sunken md:aspect-auto md:h-full md:min-h-[44rem]">
          <SwatchCrossfade
            swatchKey={page.material.id}
            className="h-full w-full"
            renderSwatch={(key) => <Photo image={swatchImage(key as MaterialId)} alt="" className="h-full w-full bg-surface-sunken" sizes="(min-width: 48rem) 58vw, 100vw" priority={key === page.material.id} />}
          />
        </HomeEditorialMotion>
        {/* The piece made in this cloth, crossing the seam onto the page. */}
        <View className="absolute -bottom-16 right-4 z-20 w-[46%] bg-surface-raised p-1.5 md:-right-16 md:bottom-16 md:w-[34%] md:p-2">
          <SwatchCrossfade swatchKey={page.material.id} className="aspect-[4/5] w-full" renderSwatch={(handle) => {
            const shown = pages.find((p) => p.material.id === handle) ?? page;
            return <Packshot image={shown.offer?.photos?.[shown.material.id] ?? shown.piece.image} alt={shown.piece.title} sizes="(min-width: 48rem) 20vw, 46vw" priority />;
          }} />
          <Text className={`${spec} px-1 pt-2 text-xs`}>{page.piece.title}</Text>
        </View>

        {/* On the phone the picker rides on the cloth plate itself, top
            edge like a swatch-book tab: the cover thesis is "start with
            the material", so the control stays in the first screen instead
            of trailing the product pitch below the fold. A texture and its
            name in the field, every cloth with its texture in the list
            (critic: the bare swatch strip read as unfinished and cramped
            on a phone). Desktop keeps it in the column, under the name. */}
        <View className="absolute inset-x-4 top-4 z-30 md:hidden">
          <SemanticSelect skin="semantic"
            label={copy.materialsHeading}
            value={page.material.id}
            onValueChange={(value) => { if (isMaterialId(value)) choose(value); }}
            options={clothOptions}
          />
        </View>
      </View>

      <View className="z-10 w-full gap-6 px-4 pb-10 pt-24 md:w-5/12 md:justify-between md:py-10 md:pl-24 md:pr-10">
        <View className="gap-4">
          <View className="flex-row flex-wrap gap-x-6 gap-y-1">
            <Text className={`${spec} text-xs`}>{page.material.family}</Text>
            <Text className={`${spec} text-xs`}>{offeredOn(page.offeredOn)}</Text>
          </View>
          <Text aria-live="polite" className={`${display} font-black leading-[0.92] text-5xl md:text-6xl`}>{page.material.name}</Text>
          <H1 id="home-title" className={`${reading} my-0 max-w-[30ch] text-lg leading-snug md:text-xl`}>{hero?.heading || copy.heroHeading}</H1>
          {hero?.body ? <P className="my-0 max-w-content-measure font-sans text-base leading-relaxed text-text-muted">{hero.body}</P> : null}
        </View>

        {/* The material choice, directly under the name it changes on
            desktop; on the phone it rides on the plate itself (below). */}
        <View className="relative z-20 hidden md:block">
          <SemanticSelect skin="semantic"
            label={copy.materialsHeading}
            value={page.material.id}
            onValueChange={(value) => { if (isMaterialId(value)) choose(value); }}
            options={clothOptions}
          />
        </View>

        <View className="gap-3 border-t border-border pt-4">
          <View className="flex-row flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <View className="gap-1">
              <Text className={`${display} text-base font-bold`}>{page.piece.title}</Text>
              <Price money={price} />
            </View>
            <Link href={productHref(page.piece.handle, page.material.id)}>
              <View className={filled}><Text className="font-sans text-base font-semibold text-on-cta">{page.piece.title}</Text></View>
            </Link>
          </View>
          {hero?.action ? (
            <Link href={hero.action.href}><View className={textLink}><Text className="font-sans text-base font-semibold text-accent underline">{hero.action.label}</Text></View></Link>
          ) : null}
        </View>

      </View>
    </Section>
  );
}

/** On web, the row crossing the middle of the window is the active one. */
function useCentredRow(onRow: (id: MaterialId) => void) {
  const list = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const node = list.current;
    if (!web || !node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      const id = entries.find((e) => e.isIntersecting)?.target.getAttribute('data-row');
      if (isMaterialId(id)) onRow(id);
    }, { rootMargin: '-45% 0px -45% 0px' });
    node.querySelectorAll('[data-row]').forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, [onRow]);
  return list;
}

/**
 * Every material, close up (critic round 1, change 2). Rows run the full
 * width. On a wide window the plate (the cloth with its piece) sticks on the
 * left and overlaps the left edge of the row in the middle of the window, so
 * it crosses the row it belongs to and no column stands empty. On a phone the
 * active row carries the plate inline.
 */
function Book({ pages, store }: { pages: readonly Page[]; store: HomeStore }) {
  const copy = homeCopy;
  const active = useStore(store, (s) => s.active) ?? pages[0]?.material.id;
  const onRow = useCallback((id: MaterialId) => store.setState({ active: id }), [store]);
  const list = useCentredRow(onRow);
  const page = pages.find((p) => p.material.id === active) ?? pages[0];
  if (!page) return null;
  const plate = (p: Page, sizes: string) => (
    <View className="relative w-full pb-[18%]">
      <SwatchCrossfade swatchKey={p.material.id} className="aspect-square w-[84%]" renderSwatch={(key) => <Photo image={swatchImage(key as MaterialId)} alt="" className="h-full w-full" sizes={sizes} />} />
      <View className="absolute bottom-0 right-0 w-[46%] bg-surface-raised p-1.5">
        <SwatchCrossfade swatchKey={p.material.id} className="aspect-[4/5] w-full" renderSwatch={(handle) => {
          const shown = pages.find((x) => x.material.id === handle) ?? p;
          return <Packshot image={shown.offer?.photos?.[shown.material.id] ?? shown.piece.image} alt="" sizes="20vw" />;
        }} />
      </View>
    </View>
  );
  return (
    <Section aria-labelledby="home-book" className="relative w-full gap-8 px-4 pb-24 pt-32 md:px-10">
      <View className="gap-4 lg:pl-[30%]">
        <H2 id="home-book" className="my-0 font-display text-4xl font-bold text-text">{copy.bookHeading}</H2>
        <P className="my-0 max-w-content-measure font-sans text-base leading-relaxed text-text-muted md:text-lg">{copy.bookBody}</P>
      </View>
      <View className="relative">
        {web ? (
          <View aria-hidden className="absolute bottom-0 left-0 top-0 z-10 hidden w-[36%] lg:flex">
            <View className="sticky top-24 w-full">{plate(page, '30vw')}</View>
          </View>
        ) : null}
        <View ref={list as never} className="border-b border-border">
          {pages.map((p) => {
            const on = p.material.id === page.material.id;
            return (
              <View key={p.material.id} {...({ dataSet: { row: p.material.id } } as object)} className={`border-t border-border lg:min-h-[22vh] lg:pl-[30%] ${on ? 'bg-surface-raised' : ''}`}>
                <View className="gap-4 py-6 lg:flex-row lg:items-baseline lg:gap-8 lg:pl-[14%] lg:pr-4">
                  <View className="w-full max-w-sm lg:hidden">{plate(p, '80vw')}</View>
                  <View className="min-w-0 flex-1 gap-2">
                    <Text className={`${display} text-3xl font-black leading-none md:text-4xl`}>{p.material.name}</Text>
                    <View className="flex-row flex-wrap gap-x-4 gap-y-1">
                      <Text className={`${spec} text-sm`}>{p.material.family}</Text>
                      <Text className={`${spec} text-sm`}>{offeredOn(p.offeredOn)}</Text>
                    </View>
                  </View>
                  <View className="gap-1 lg:w-64 lg:items-end">
                    <Link href={productHref(p.piece.handle, p.material.id)}>
                      <View className={textLink}><Text className="font-sans text-base font-semibold text-accent underline">{p.piece.title}</Text></View>
                    </Link>
                    <Price money={p.offer?.priceFrom} />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </Section>
  );
}

function MaterialIndex({ home }: { home: HomeView }) {
  const picker = useInstanceStore<{ material: MaterialId | null; active: MaterialId | null }>(() => ({ material: null, active: null }));
  const selected = useStore(picker, (s) => s.material);
  const setSelected = (next: MaterialId | null) => picker.setState({ material: next });
  const web = Platform.OS === 'web';
  const featured = home.page.sections.find((section) => section.kind === 'productRail');
  const hero = home.page.hero;
  const pieces = featured?.products ?? [];
  const materials = availableHomeMaterials(pieces.flatMap(({ handle }) => home.offers.get(handle) ?? []));
  const pages = bookPages(home, materials, pieces);
  useUrlMaterial(picker, materials.map(({ id }) => id).join(','));
  if (!featured || !hero || !pages.length) return <PageSections page={home.page} />;
  const active = materials.find((material) => material.id === selected);
  const cards = featured.products.filter(({ handle }) => matchesHomeMaterial(home.offers.get(handle), active?.id ?? null));
  const image = hero.impact !== 'low' && hero.image ? hero.image : null;
  const afterHero = home.page.sections.filter((section) => section.key !== featured.key);
  const collection = web ? afterHero.find((section) => section.kind === 'bento' && section.register === 'B1') : undefined;

  return (
    <View className="w-full">
      <Cover home={home} pages={pages} store={picker} />
      <Book pages={pages} store={picker} />
      {image ? <HomeEditorialMotion className="aspect-[3/2] w-full md:aspect-[21/9]"><Photo image={photoSource(image)} alt={image.alt} className="h-full w-full" sizes="100vw" /></HomeEditorialMotion> : null}
      <View className="w-full max-w-content-wide gap-16 self-center px-4 pt-12 md:px-10">
        {collection ? (
          <HomeBentoMotion><SectionList sections={[collection]} /></HomeBentoMotion>
        ) : null}
        <Section aria-labelledby="atelier-featured-heading" className="gap-6">
          <View className="flex-row flex-wrap items-baseline justify-between gap-3 border-t border-border pt-5">
            <H2 id="atelier-featured-heading" aria-live="polite" className="my-0 font-display text-2xl font-semibold text-text">
              {active ? `${homeCopy.materialsShowing} ${active.name.toLowerCase()}` : featured.heading}
            </H2>
            {active ? <Pressable role="button" onPress={() => { setSelected(null); writeUrl(null); }} className="min-h-11 justify-center"><Text className={`font-sans text-base ${LINK_TEXT}`}>{homeCopy.materialsClear}</Text></Pressable> : null}
          </View>
          <HomeMaterialMotion selection={active?.id ?? null}>
            <View className="gap-y-8 sm:-mx-3 sm:flex-row sm:flex-wrap">
              {cards.map((product) => {
                const offer = home.offers.get(product.handle);
                const price = offer?.priceFrom;
                const image = (active && offer?.photos?.[active.id]) || product.image;
                return (
                  <View key={product.handle} className="sm:w-1/2 sm:px-3 xl:w-1/3">
                    <Link href={productHref(product.handle, active?.id ?? null)}>
                      <View className="group gap-3">
                        {image ? <Photo image={photoSource(image)} alt={image.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 80rem) 30vw, (min-width: 40rem) 48vw, 100vw" /> : null}
                        <Text className="font-display text-xl font-semibold leading-tight text-text group-hover:underline">{product.title}</Text>
                        <View className="flex-row flex-wrap justify-between gap-2">
                          <Text className="font-sans text-sm text-text-muted">{product.collection}</Text>
                          {price ? <Text className="font-sans text-sm tabular-nums text-text">{homeCopy.fromPrefix} {formatMoney(price)}</Text> : null}
                        </View>
                      </View>
                    </Link>
                  </View>
                );
              })}
            </View>
          </HomeMaterialMotion>
        </Section>
        {afterHero.filter((section) => section.key !== collection?.key).map((section) => (
          section.kind === 'bento' && section.register === 'B1'
            ? <HomeBentoMotion key={section.key}><SectionList sections={[section]} /></HomeBentoMotion>
            : <SectionList key={section.key} sections={[section]} />
        ))}
      </View>
    </View>
  );
}

/** The Atelier storefront's editorial landing page, not the Showcase or the Shop catalog. */
export function HomeScreen() {
  const { load, retry } = useLoad(undefined, () => fetchHome(
    contentOrigin(),
    Platform.OS === 'web' ? 'web' : 'app',
    async (handle) => {
      const { readProduct } = await import('../../storefront/use-product');
      const result = await readProduct(handle);
      if (result.state === 'error') throw new Error('Featured product could not be loaded');
      if (result.state !== 'ready') return null;
      const detail = result.value;
      return {
        handle: detail.content.handle,
        materialValues: detail.variants.flatMap(({ options }) => Object.values(options)),
        priceFrom: detail.priceFrom,
        photos: Object.fromEntries(detail.variants.flatMap((variant) => {
          const gallery = galleryForChoice(detail, variant.options);
          const photo = gallery.finishPhotoCount ? gallery.images[0] : undefined;
          return photo ? Object.values(variant.options).map((key) => [key, photo]) : [];
        })),
      };
    },
  ));
  const home = load.state === 'ready' ? load.value : null;
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {home ? <MaterialIndex home={home} /> : null}
      {load.state === 'loading' ? <PageSkeleton /> : null}
      {load.state === 'error' ? <LoadFailed onRetry={retry} /> : null}
      <View className="w-full max-w-content-wide gap-4 self-center px-4 pb-24 pt-8 md:px-10">
        {load.state === 'missing' ? (
          <>
            <H1 className="my-0 font-display text-4xl font-bold text-text">{homeCopy.missingHeading}</H1>
            <P className="my-0 font-sans text-base text-text-muted">{homeCopy.missingBody}</P>
          </>
        ) : null}
        {home?.incompleteFeaturedProducts ? (
          <>
            <P accessibilityLiveRegion="polite" className="my-0 font-sans text-base text-text-muted">{homeCopy.featuredFailed}</P>
            <Button variant="outline" title={homeCopy.featuredRetry} onPress={retry} className="self-start" />
          </>
        ) : null}
        {/* The exits stand in for the page only when it is missing or failed; a loaded Home has its own actions. */}
        {home ? null : (
          <View className="flex-row flex-wrap gap-3">
            <LinkButton variant="outline" href="/shop" title={homeCopy.shopAction} />
            <LinkButton variant="outline" href="/showroom" title={homeCopy.showroomAction} />
          </View>
        )}
      </View>
    </StorefrontPage>
  );
}
