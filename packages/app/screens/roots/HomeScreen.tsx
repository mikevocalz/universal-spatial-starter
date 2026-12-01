'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { Select, useInstanceStore, useStore } from '@acme/ui';
import { ImageReveal, SharedElementSource, SwatchCrossfade } from '@acme/ui/motion-recipes';
import { Photo } from '@acme/ui/Photo';
import { H1, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import type { Load } from '../../content/load';
import type { ProductCard } from '../../content/model';
import { contentOrigin } from '../../content/origin';
import { PageSections, SectionList } from '../../content/PageSections';
import { photoSource } from '../../content/photo-source';
import { useLoad } from '../../content/use-load';
import { BookHeading, BookSkeleton, ClothChips, display, displaySize, filled, isMaterialId, materialOf, Packshot, Price, reading, ruled, spec, StorefrontState, swatchOf, textLink, useFamily, useOfferedOn, useOnline } from '../../storefront/book/parts';
import { commerceClient } from '../../storefront/bag';
import type { Material, MaterialId } from '../../storefront/materials';
import { MATERIAL_PARAM } from '../../storefront/product-detail';
import { fill } from '../../storefront/copy-model';
import { useCopy } from '../../storefront/storefront-copy';
import { HomeEditorialMotion, HomeMaterialMotion } from './HomeMotion';
import { availableHomeMaterials, fetchHome, homeOffer, matchesHomeMaterial, type HomeOffer, type HomeView } from './home-model';

// The storefront home in the Sample book (R13). The published Payload page
// `home` supplies the hero words, the featured pieces, B1 and the closing
// band; Medusa the prices. One material choice runs the page: the cover's
// cloth, the plate in the book, the piece index filter and `?material=`.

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
    const piece = offered.find((p) => home.offers.get(p.handle)?.photographedIn === material.id)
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
  const copy = useCopy('home');
  const shared = useCopy('shared');
  const family = useFamily();
  const offeredOn = useOfferedOn();
  const chosen = useStore(store, (s) => s.material);
  const page = pages.find((p) => p.material.id === chosen) ?? pages.find((p) => p.material.id === 'sage-wool') ?? pages[0];
  const hero = home.page.hero;
  if (!page) return null;
  const choose = (id: MaterialId) => {
    store.setState({ material: id, active: id });
    writeUrl(id);
  };
  const price = page.offer?.priceByMaterial?.[page.material.id] ?? page.offer?.priceFrom ?? null;
  const nameMeasure = useFitNameToColumn(page.material.name);
  const clothOptions = pages.map((p) => ({
    value: p.material.id,
    label: p.material.name,
    preview: <Photo image={swatchOf(p.material.id)} alt="" className="h-full w-full" sizes="36px" />,
  }));
  return (
    <Section aria-labelledby="home-title" className="relative w-full md:min-h-[44rem] md:flex-row">
      <View className="relative w-full md:w-7/12">
        <HomeEditorialMotion className="aspect-square w-full bg-surface-sunken md:aspect-auto md:h-full md:min-h-[44rem]">
          <SwatchCrossfade
            swatchKey={page.material.id}
            className="h-full w-full"
            renderSwatch={(key) => <Photo image={swatchOf(key as MaterialId)} alt="" className="h-full w-full bg-surface-sunken" sizes="(min-width: 48rem) 58vw, 100vw" priority={key === page.material.id} />}
          />
        </HomeEditorialMotion>
        {/* The piece made in this cloth, crossing the seam onto the page. */}
        <View className="absolute -bottom-16 right-4 z-20 w-[46%] bg-surface-raised p-1.5 md:-right-16 md:bottom-16 md:w-[34%] md:p-2">
          <SwatchCrossfade swatchKey={page.piece.handle} className="aspect-[4/5] w-full" renderSwatch={(handle) => {
            const shown = pages.find((p) => p.piece.handle === handle)?.piece ?? page.piece;
            return <Packshot image={shown.image} alt={shown.title} sizes="(min-width: 48rem) 20vw, 46vw" priority />;
          }} />
          <Text className={`${spec} px-1 pt-2 text-xs`}>{fill(shared.photographedIn, { cloth: (pages.find((p) => p.material.id === page.offer?.photographedIn)?.material.name ?? page.material.name).toLowerCase() })}</Text>
        </View>

        {/* On the phone the picker rides on the cloth plate itself, top
            edge like a swatch-book tab: the cover thesis is "start with
            the material", so the control stays in the first screen instead
            of trailing the product pitch below the fold. A texture and its
            name in the field, every cloth with its texture in the list
            (critic: the bare swatch strip read as unfinished and cramped
            on a phone). Desktop keeps it in the column, under the name. */}
        <View className="absolute inset-x-4 top-4 z-30 md:hidden">
          <Select
            label={copy.railLabel}
            value={page.material.id}
            onValueChange={(value) => { if (isMaterialId(value)) choose(value); }}
            options={clothOptions}
          />
        </View>
      </View>

      <View className="z-10 w-full gap-6 px-4 pb-10 pt-24 md:w-5/12 md:justify-between md:py-10 md:pl-24 md:pr-10">
        <View className="gap-4">
          <View className="flex-row flex-wrap gap-x-6 gap-y-1">
            <Text className={`${spec} text-xs`}>{family(page.material.family)}</Text>
            <Text className={`${spec} text-xs`}>{offeredOn(page.offeredOn)}</Text>
          </View>
          <Text ref={nameMeasure.ref} aria-live="polite" style={nameMeasure.px ? { fontSize: nameMeasure.px } : undefined} className={`${display} font-black leading-[0.92] ${displaySize(page.material.name, ['text-5xl md:text-6xl xl:text-7xl', 'text-4xl md:text-5xl xl:text-6xl', 'text-3xl md:text-4xl xl:text-4xl'])}`}>{page.material.name}</Text>
          <H1 id="home-title" className={`${reading} my-0 max-w-[30ch] text-lg leading-snug md:text-xl`}>{hero?.heading || copy.coverHeading}</H1>
          {hero?.body ? <P className="my-0 max-w-content-measure font-sans text-base leading-relaxed text-text-muted">{hero.body}</P> : null}
        </View>

        {/* The material choice, directly under the name it changes on
            desktop; on the phone it rides on the plate itself (below). */}
        <View className="relative z-20 hidden md:block">
          <Select
            label={copy.railLabel}
            value={page.material.id}
            onValueChange={(value) => { if (isMaterialId(value)) choose(value); }}
            options={clothOptions}
          />
        </View>

        <View className="gap-3 border-t border-border pt-4">
          <View className="flex-row flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <View className="gap-1">
              <Text className={`${display} text-base font-bold`}>{page.piece.title}</Text>
              <Price money={price} cloth={page.offer?.priceByMaterial?.[page.material.id] ? page.material.name : null} from />
            </View>
            <Link href={productHref(page.piece.handle, page.material.id)}>
              <View className={filled}><Text className="font-sans text-base font-semibold text-on-cta">{fill(copy.coverAction, { piece: page.piece.title })}</Text></View>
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
  const copy = useCopy('home');
  const family = useFamily();
  const offeredOn = useOfferedOn();
  const active = useStore(store, (s) => s.active) ?? pages[0]?.material.id;
  const onRow = useCallback((id: MaterialId) => store.setState({ active: id }), [store]);
  const list = useCentredRow(onRow);
  const page = pages.find((p) => p.material.id === active) ?? pages[0];
  if (!page) return null;
  const plate = (p: Page, sizes: string) => (
    <View className="relative w-full pb-[18%]">
      <SwatchCrossfade swatchKey={p.material.id} className="aspect-square w-[84%]" renderSwatch={(key) => <Photo image={swatchOf(key as MaterialId)} alt="" className="h-full w-full" sizes={sizes} />} />
      <View className="absolute bottom-0 right-0 w-[46%] bg-surface-raised p-1.5">
        <SwatchCrossfade swatchKey={p.piece.handle} className="aspect-[4/5] w-full" renderSwatch={(handle) => {
          const shown = pages.find((x) => x.piece.handle === handle)?.piece ?? p.piece;
          return <Packshot image={shown.image} alt="" sizes="20vw" />;
        }} />
      </View>
    </View>
  );
  return (
    <Section aria-labelledby="home-book" className="relative w-full gap-8 px-4 pb-24 pt-32 md:px-10">
      <View className="gap-4 lg:pl-[30%]">
        <BookHeading id="home-book">{copy.bookHeading}</BookHeading>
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
                <Pressable onPress={() => onRow(p.material.id)} className="gap-4 py-6 lg:flex-row lg:items-baseline lg:gap-8 lg:pl-[14%] lg:pr-4">
                  {on ? <View className="w-full max-w-sm lg:hidden">{plate(p, '80vw')}</View> : null}
                  <View className="min-w-0 flex-1 gap-2">
                    <Text className={`${display} text-3xl font-black leading-none md:text-4xl`}>{p.material.name}</Text>
                    <View className="flex-row flex-wrap gap-x-4 gap-y-1">
                      <Text className={`${spec} text-sm`}>{family(p.material.family)}</Text>
                      <Text className={`${spec} text-sm`}>{offeredOn(p.offeredOn)}</Text>
                    </View>
                  </View>
                  <View className="gap-1 lg:w-64 lg:items-end">
                    <Link href={productHref(p.piece.handle, p.material.id)}>
                      <View className={textLink}><Text className="font-sans text-base font-semibold text-accent underline">{fill(copy.bookAction, { piece: p.piece.title })}</Text></View>
                    </Link>
                    <Price money={p.offer?.priceByMaterial?.[p.material.id] ?? p.offer?.priceFrom} cloth={p.offer?.priceByMaterial?.[p.material.id] ? p.material.name : null} from align={web ? 'right' : 'left'} size="text-sm" />
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>
    </Section>
  );
}

/** The featured pieces as book rows, narrowed by the chosen material. */
function PieceIndex({ home, heading, pieces, store, retry }: { home: HomeView; heading: string; pieces: readonly ProductCard[]; store: HomeStore; retry: () => void }) {
  const copy = useCopy('home');
  const material = useStore(store, (s) => s.material);
  const page = material ? pieces.filter((p) => matchesHomeMaterial(home.offers.get(p.handle), material)) : pieces;
  const clothName = materialOf(material)?.name ?? '';
  return (
    <Section aria-labelledby="home-index" className="w-full gap-6 px-4 pb-24 md:px-10">
      <View className="gap-3 md:flex-row md:items-end md:justify-between">
        <BookHeading id="home-index">{material ? fill(copy.indexShowing, { cloth: clothName.toLowerCase() }) : heading || copy.indexHeading}</BookHeading>
        {material ? (
          <Pressable role="button" onPress={() => { store.setState({ material: null }); writeUrl(null); }} className={`${ruled} self-start`}>
            <Text className="font-sans text-base font-semibold text-text">{copy.indexShowEvery}</Text>
          </Pressable>
        ) : <P className="my-0 max-w-sm font-sans text-base text-text-muted">{copy.indexBody}</P>}
      </View>
      {home.incompleteFeaturedProducts ? (
        <View className="flex-row flex-wrap items-center gap-3">
          <Text accessibilityLiveRegion="polite" className={`${reading} text-base`}>{copy.featuredPartial}</Text>
          <Pressable role="button" onPress={retry} className={ruled}><Text className="font-sans text-base font-semibold text-text">{copy.featuredRetry}</Text></Pressable>
        </View>
      ) : null}
      <HomeMaterialMotion selection={material}>
        {page.length === 0 ? (
          <Text className={`${reading} border-t border-border py-6 text-base`}>{fill(copy.indexEmpty, { cloth: clothName.toLowerCase() })}</Text>
        ) : (
          <View role="list" className="border-b border-border">
            {page.map((piece, i) => {
              const offer = home.offers.get(piece.handle);
              const price = material ? offer?.priceByMaterial?.[material] ?? offer?.priceFrom : offer?.priceFrom;
              return (
                <Link key={piece.handle} href={productHref(piece.handle, material)}>
                  <View role="listitem" className="group flex-row items-center gap-4 border-t border-border py-3 hover:bg-surface-raised md:gap-8 md:py-4">
                    <Text className={`${spec} hidden w-8 text-sm md:flex md:pl-2`}>{String(i + 1).padStart(2, '0')}</Text>
                    <View className={`${i === 0 ? 'w-28 md:w-56' : 'w-20 md:w-28'} shrink-0`}>
                      <SharedElementSource id={piece.handle} className="w-full">
                        <Packshot image={piece.image} alt={piece.title} sizes={i === 0 ? '(min-width: 48rem) 224px, 112px' : '(min-width: 48rem) 112px, 80px'} />
                      </SharedElementSource>
                    </View>
                    <View className="min-w-0 flex-1 gap-2 md:flex-row md:items-center md:gap-8">
                      <Text className={`${display} text-lg font-black leading-tight group-hover:underline md:w-2/5 ${i === 0 ? 'md:text-3xl' : 'md:text-2xl'}`}>{piece.title}</Text>
                      {piece.collection ? <Text className={`${spec} text-xs md:w-1/5 md:text-sm`}>{piece.collection}</Text> : null}
                      <View className="md:w-1/5"><ClothChips cloths={offer?.priceByMaterial ? Object.keys(offer.priceByMaterial) : []} /></View>
                    </View>
                    <View className="w-28 md:w-36 md:pr-2">
                      <Price money={price} cloth={material && offer?.priceByMaterial?.[material] ? clothName : null} from align="right" size="text-sm md:text-base" />
                    </View>
                  </View>
                </Link>
              );
            })}
          </View>
        )}
      </HomeMaterialMotion>
      <Link href="/shop"><View className={`${ruled} self-start`}><Text className="font-sans text-base font-semibold text-text">{copy.shopAction}</Text></View></Link>
    </Section>
  );
}

function HomeBody({ home, retry }: { home: HomeView; retry: () => void }) {
  const featured = home.page.sections.find((section) => section.kind === 'productRail');
  const rail = home.page.sections.find((section) => section.kind === 'materialRail');
  const pieces = featured?.kind === 'productRail' ? featured.products : [];
  const picked = rail?.kind === 'materialRail' && rail.materials.length ? new Set(rail.materials.map(({ key }) => key)) : null;
  const materials = availableHomeMaterials(pieces.flatMap(({ handle }) => home.offers.get(handle) ?? [])).filter(({ id }) => !picked || picked.has(id));
  const pages = bookPages(home, materials, pieces);
  const store = useInstanceStore<{ material: MaterialId | null; active: MaterialId | null }>(() => ({ material: null, active: null }));
  useUrlMaterial(store, materials.map((m) => m.id).join(','));
  const hero = home.page.hero;
  const room = hero && hero.impact !== 'low' ? hero.image : null;
  const bento = home.page.sections.filter((s) => s.kind === 'bento');
  const rest = home.page.sections.filter((s) => s.kind !== 'bento' && s.kind !== 'productRail' && s.kind !== 'materialRail');
  if (!featured || pages.length === 0) return <PageSections page={home.page} />;
  return (
    <View className="w-full">
      <Cover home={home} pages={pages} store={store} />
      <Book pages={pages} store={store} />
      {room ? (
        <View className="w-full px-4 pb-24 md:px-10">
          <ImageReveal className="aspect-[3/2] w-full md:aspect-[21/9]">
            <Photo image={photoSource(room)} alt={room.alt} className="h-full w-full bg-surface-sunken" sizes="100vw" />
          </ImageReveal>
        </View>
      ) : null}
      <View className="w-full max-w-content-wide self-center px-4 pb-24 md:px-10"><SectionList sections={bento} /></View>
      <PieceIndex home={home} heading={featured.kind === 'productRail' ? featured.heading : ''} pieces={pieces} store={store} retry={retry} />
      <View className="w-full max-w-content-wide self-center px-4 pb-24 md:px-10"><SectionList sections={rest} /></View>
    </View>
  );
}

/** The ATELIER storefront home on web and in the app. */
/** Fits the cover name to its column: measures each word in the live display
 * face and solves the size where the widest word fills the column exactly. */
function useFitNameToColumn(name: string) {
  const ref = useRef(null);
  const [px, setPx] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const fit = () => {
      const el = ref.current as unknown as HTMLElement | null;
      if (!el) return;
      const cs = window.getComputedStyle(el);
      const probe = document.createElement('span');
      probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-family:${cs.fontFamily};font-weight:${cs.fontWeight};font-size:100px;letter-spacing:${cs.letterSpacing};text-transform:${cs.textTransform}`;
      document.body.appendChild(probe);
      let widest = 0;
      for (const word of name.split(/\s+/)) {
        probe.textContent = word;
        widest = Math.max(widest, probe.getBoundingClientRect().width);
      }
      probe.remove();
      const colW = el.clientWidth;
      if (widest > 0 && colW > 0) {
        const fitted = Math.max(22, Math.min(76, Math.floor(((colW * 100) / widest) * 0.92)));
        el.style.setProperty('font-size', `${fitted}px`, 'important');
        setPx(fitted);
      }
    };
    fit();
    // The display font loads in unicode-range subsets on demand: measuring
    // before the needed subset arrives gives fallback-metrics widths. Re-fit
    // once the exact glyphs are loaded, again on the document fonts, once
    // more after a settle delay, and whenever the column itself resizes.
    const el = ref.current as unknown as HTMLElement | null;
    if (el && document.fonts?.load) {
      const fam = window.getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/["']/g, '');
      if (fam) document.fonts.load(`100px ${fam}`, name).then(fit).catch(() => {});
    }
    document.fonts?.ready.then(fit).catch(() => {});
    const settle = setTimeout(fit, 800);
    const ro = new ResizeObserver(fit);
    if (el) ro.observe(el);
    window.addEventListener('resize', fit);
    return () => {
      clearTimeout(settle);
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [name]);
  return { ref, px };
}

export function HomeScreen({ initial }: { initial?: Load<HomeView> } = {}) {
  const surface = web ? 'web' : 'app';
  const online = useOnline();
  // The web root passes the server's read (hero, pieces and prices in the
  // HTML); the app, and a web build that could not reach Payload, read here.
  const { load, retry } = useLoad(initial, () => fetchHome(contentOrigin(), surface, async (handle) => {
    const product = await (await commerceClient()).products.byHandle(handle);
    return product ? homeOffer(product, surface) : null;
  }));
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {load.state === 'ready' ? <HomeBody home={load.value} retry={retry} /> : null}
      {load.state === 'loading' ? <BookSkeleton variant="home" /> : null}
      {load.state === 'error' ? <StorefrontState kind={online ? 'error' : 'offline'} onRetry={retry} /> : null}
      {load.state === 'missing' ? <StorefrontState kind="unpublished" /> : null}
    </StorefrontPage>
  );
}
