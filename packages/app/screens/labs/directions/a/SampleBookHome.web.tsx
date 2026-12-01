'use client';
import { use, useCallback, useEffect, useRef } from 'react';
import { Link } from 'solito/link';
import { heroImage, productImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { useInstanceStore, useStore } from '@acme/ui';
import { ImageReveal, SwatchCrossfade } from '@acme/ui/motion-recipes';
import { ScrollHero, SmoothScrollerContext } from '@acme/ui/motion-recipes/web';
import { H1, H2, Main, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { sampleBookHome as copy, sampleBookShared as shared } from '../../../../storefront/copy/sample-book';
import { formatDimensions } from '../../../../storefront/dimensions';
import type { MaterialId } from '../../../../storefront/materials';
import type { ClothPage, PieceCard } from './model';
import { SampleBento, type SampleBentoModule } from './SampleBento.web';
import { ClothChips, SpecPrice, action, display, floated, links, photoOf, reading, swatchOf, wide } from './parts.web';

type Pages = readonly ClothPage[];

/** The cloth's name as large as the label allows, by its longest word, so "Terracotta" never splits. */
function coverNameSize(name: string) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  return longest <= 5 ? 'text-4xl md:text-7xl' : longest <= 8 ? 'text-3xl md:text-6xl' : 'text-2xl md:text-5xl';
}

/** Pointing at or focusing a tab previews its cloth; Pressable renders a real <button> on web, so these are DOM events. */
const previewOn = (preview: () => void) => ({ onMouseEnter: preview, onFocus: preview }) as object;

function Packshot({ piece, sizes, priority }: { piece: PieceCard; sizes: string; priority?: boolean }) {
  return piece.packshot ? <Photo image={photoOf(piece.packshot)} alt={piece.packshot.alt || piece.title} className="h-full w-full bg-surface-sunken" sizes={sizes} priority={priority} /> : null;
}

/**
 * The cover. Ground: the chosen cloth at full bleed, scrubbed by ScrollHero
 * (it drifts and pushes in as the page scrolls). Subject: the sample card with
 * the cloth's name at poster scale. Float: the piece photographed in that
 * cloth, tipped in over the card's corner. Pointing at, focusing or pressing
 * a tab in the index swaps cloth and piece together through SwatchCrossfade.
 */
function Cover({ pages }: { pages: Pages }) {
  const first = pages[0];
  const store = useInstanceStore<{ id: MaterialId | undefined }>(() => ({ id: pages.find((p) => p.material.id === 'sage-wool')?.material.id ?? first?.material.id }));
  const id = useStore(store, (s) => s.id);
  const page = pages.find((p) => p.material.id === id) ?? first;
  if (!page) return null;
  const pick = (next: MaterialId) => store.setState({ id: next });
  const { answer } = page;
  return (
    <ScrollHero
      className="h-[88svh] min-h-[38rem] w-full overflow-hidden md:h-[calc(100svh-3.5rem)]"
      copyClassName="h-full w-full"
      media={
        <SwatchCrossfade
          swatchKey={page.material.id}
          className="h-full w-full"
          renderSwatch={(key) => <Photo image={swatchOf(key as MaterialId)} alt="" className="h-full w-full bg-surface-sunken" sizes="100vw" priority={key === page.material.id} />}
        />
      }
    >
      <View className="h-full w-full justify-end gap-4 p-4 md:p-8">
        {/* Float: the piece photographed in the cloth, crossing the card's top edge. */}
        <View {...floated} className="absolute right-4 top-6 z-20 w-[44%] max-w-80 bg-surface-raised p-1.5 md:left-[41%] md:right-auto md:top-[7%] md:w-[22%] md:p-2">
          <SwatchCrossfade swatchKey={answer.handle} className="aspect-[4/5] w-full" renderSwatch={(handle) => {
            const piece = pages.find((p) => p.answer.handle === handle)?.answer ?? answer;
            return <Packshot piece={piece} sizes="(min-width: 48rem) 24vw, 44vw" />;
          }} />
          <Text className={`font-mono px-1 pt-2 text-xs text-text-muted`}>{shared.photographedIn(page.material.name)}</Text>
        </View>

        {/* The index tabs: ten cloths down the right edge on wide screens, a strip on phones. */}
        <View role="group" aria-label={copy.railLabel} className="z-10 -mx-4 flex-row gap-1 overflow-x-auto px-4 pb-1 md:absolute md:right-0 md:top-1/2 md:mx-0 md:-translate-y-1/2 md:flex-col md:gap-0 md:overflow-visible md:px-0 md:pb-0">
          {pages.map((p) => {
            const on = p.material.id === page.material.id;
            return (
              <Pressable
                key={p.material.id}
                aria-pressed={on}
                aria-label={p.material.name}
                onPress={() => pick(p.material.id)}
                {...previewOn(() => pick(p.material.id))}
                className={`min-h-12 shrink-0 flex-row items-center gap-3 bg-surface-raised p-1.5 focus-visible:outline-2 focus-visible:outline-focus md:w-60 md:border-b md:border-border md:py-1 md:pr-4 ${on ? 'md:-translate-x-6' : ''}`}
              >
                <View className={`size-10 overflow-hidden border-2 ${on ? 'border-text' : 'border-transparent'}`}>
                  <Photo image={swatchOf(p.material.id)} alt="" className="h-full w-full" sizes="40px" />
                </View>
                <Text className={`${reading} hidden whitespace-nowrap text-sm md:flex ${on ? 'font-bold' : ''}`}>{p.material.name}</Text>
                <Text className={`font-mono ml-auto hidden text-xs text-text-muted md:flex`}>{String(p.page).padStart(2, '0')}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Subject: the sample card. */}
        <View className="z-10 w-full gap-4 bg-surface-raised p-5 md:mb-0 md:max-w-[40rem] md:p-8">
          <View className="flex-row gap-6">
            <Text className={`font-mono text-xs text-text-muted`}>{shared.clothOf(page.page, pages.length)}</Text>
            <Text className={`font-mono text-xs text-text-muted`}>{shared.family[page.material.family]}</Text>
          </View>
          <Text aria-live="polite" className={`${display} break-normal font-black leading-[0.95] ${coverNameSize(page.material.name)}`}>{page.material.name}</Text>
          <H1 className={`${reading} my-0 max-w-[34ch] text-base leading-snug md:text-lg`}>{copy.heading}</H1>
          <View className="flex-row flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border pt-4">
            <View className="gap-1">
              <Text className={`${wide} text-base font-semibold`}>{answer.title}</Text>
              <View className="flex-row gap-3">
                <Text className={`font-mono text-sm text-text-muted`}>{shared.madeUpIn(page.pieceCount)}</Text>
                <SpecPrice money={answer.price} from className="text-sm" />
              </View>
            </View>
            <Link href={links.product(answer.handle)}>
              <View className={action}>
                <Text className="font-sans text-base font-semibold text-on-cta">{copy.coverAction(answer.title)}</Text>
              </View>
            </Link>
          </View>
        </View>
      </View>
    </ScrollHero>
  );
}

/**
 * The book: the plate on the left sticks while the pages scroll past on the
 * right; the page crossing the middle of the scroller sets the plate, and
 * SwatchCrossfade turns cloth and piece. Ten pages at about a fifth of a
 * screen each keep the pinned run under two screens (GRAMMAR.md limit 2.5).
 */
function useCentredPage(onPage: (id: MaterialId) => void) {
  const scroller = use(SmoothScrollerContext);
  const list = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const root = scroller?.current ?? null;
    const node = list.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        const id = hit?.target.getAttribute('data-page');
        if (id) onPage(id as MaterialId);
      },
      { root, rootMargin: '-45% 0px -45% 0px' },
    );
    node.querySelectorAll('[data-page]').forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, [onPage, scroller]);
  return list;
}

function Book({ pages }: { pages: Pages }) {
  const store = useInstanceStore<{ id: MaterialId | undefined }>(() => ({ id: pages[0]?.material.id }));
  const id = useStore(store, (s) => s.id);
  const onPage = useCallback((next: MaterialId) => store.setState({ id: next }), [store]);
  const list = useCentredPage(onPage);
  const page = pages.find((p) => p.material.id === id) ?? pages[0];
  if (!page) return null;
  return (
    <Section aria-labelledby="a-book" className="w-full px-4 pb-24 pt-20 md:px-8 lg:flex-row lg:items-start lg:gap-12">
      <View className="hidden lg:sticky lg:top-20 lg:flex lg:w-5/12 lg:shrink-0">
        <View className="relative w-full pb-[18%]">
          <SwatchCrossfade swatchKey={page.material.id} className="aspect-square w-[84%]" renderSwatch={(key) => <Photo image={swatchOf(key as MaterialId)} alt="" className="h-full w-full" sizes="36vw" />} />
          <View {...floated} className="absolute bottom-0 right-0 w-[46%] bg-surface-raised p-2">
            <SwatchCrossfade swatchKey={page.answer.handle} className="aspect-[4/5] w-full" renderSwatch={(handle) => {
              const piece = pages.find((p) => p.answer.handle === handle)?.answer ?? page.answer;
              return <Packshot piece={piece} sizes="20vw" />;
            }} />
          </View>
        </View>
        <Text aria-live="polite" className={`font-mono mt-4 text-sm text-text-muted`}>
          {page.material.name}. {page.answer.title}, {shared.photographedIn(page.material.name).toLowerCase()}.
        </Text>
      </View>

      <View className="min-w-0 flex-1">
        <H2 id="a-book" className={`${display} my-0 text-3xl font-black leading-none md:text-5xl`}>{copy.bookHeading}</H2>
        <P className={`font-sans mb-10 mt-4 max-w-content-measure text-base leading-relaxed text-text-muted md:text-lg`}>{copy.bookBody}</P>
        <View ref={list as never} className="border-b border-border">
          {pages.map((p) => (
            <View
              key={p.material.id}
              {...({ dataSet: { page: p.material.id } } as object)}
              className={`gap-4 border-t border-border py-6 lg:min-h-[19vh] lg:flex-row lg:items-baseline lg:gap-8 ${p.material.id === page.material.id ? 'lg:bg-surface-raised' : ''}`}
            >
              {/* Phones get the plate inline: the cloth strip with the piece crossing its corner. */}
              <View className="relative mb-6 lg:hidden">
                <Photo image={swatchOf(p.material.id)} alt="" className="aspect-[2/1] w-full" sizes="100vw" />
                <View className="absolute -bottom-6 right-3 w-28 bg-surface-raised p-1"><View className="aspect-[4/5] w-full"><Packshot piece={p.answer} sizes="112px" /></View></View>
              </View>
              <Text className={`font-mono text-sm text-text-muted lg:w-10 lg:pl-3`}>{String(p.page).padStart(2, '0')}</Text>
              <View className="min-w-0 flex-1 gap-2">
                <Text className={`${display} text-3xl font-black leading-none md:text-4xl`}>{p.material.name}</Text>
                <View className="flex-row flex-wrap gap-x-4 gap-y-1">
                  <Text className={`font-mono text-sm text-text-muted`}>{shared.family[p.material.family]}</Text>
                  <Text className={`font-mono text-sm text-text-muted`}>{shared.madeUpIn(p.pieceCount)}</Text>
                </View>
              </View>
              <View className="gap-1 lg:w-72 lg:items-end lg:pr-3">
                <Link href={links.product(p.answer.handle)}>
                  <Text className={`font-sans min-h-11 py-2.5 text-base font-semibold text-accent underline`}>{copy.bookAction(p.answer.title)}</Text>
                </Link>
                <SpecPrice money={p.answer.price} from className="text-sm" />
              </View>
            </View>
          ))}
        </View>
      </View>
    </Section>
  );
}

function bentoModules(): SampleBentoModule[] {
  const b = copy.b1;
  const fill = 'h-full w-full bg-surface-sunken';
  return [
    { id: 'room', dominant: true, span: { cols: 7, rows: 2 }, compactOrder: 1, compactAspect: 'aspect-[4/5]', title: b.room.title, body: b.room.body, action: { label: b.room.action, href: links.collection('soft-forms') }, media: <Photo image={productImage('arc-sofa', 'lifestyle')} alt={b.room.alt} className={fill} sizes="(min-width: 48rem) 58vw, 100vw" /> },
    { id: 'cloth', span: { cols: 5, rows: 1 }, compactOrder: 2, compactAspect: 'aspect-[3/2]', title: b.cloth.title, body: b.cloth.body, action: { label: b.cloth.action, href: links.product('cove-loveseat') }, media: <Photo image={swatchOf('sage-wool')} alt="" className={fill} sizes="(min-width: 48rem) 42vw, 100vw" /> },
    { id: 'daybed', span: { cols: 5, rows: 1 }, compactOrder: 3, compactAspect: 'aspect-[3/2]', title: b.daybed.title, body: b.daybed.body, action: { label: b.daybed.action, href: links.product('drift-daybed') }, media: <Photo image={productImage('drift-daybed', 'lifestyle')} alt={b.daybed.alt} className={fill} sizes="(min-width: 48rem) 42vw, 100vw" /> },
    { id: 'walnut', span: { cols: 4, rows: 1 }, compactOrder: 5, compactAspect: 'aspect-[2/1]', title: b.walnut.title, body: b.walnut.body, action: { label: b.walnut.action, href: links.collection('walnut-line') }, media: <Photo image={swatchOf('walnut')} alt="" className={fill} sizes="(min-width: 48rem) 33vw, 100vw" /> },
    { id: 'stone', span: { cols: 8, rows: 1 }, compactOrder: 4, compactAspect: 'aspect-[3/2]', title: b.stone.title, body: b.stone.body, action: { label: b.stone.action, href: links.product('terra-dining-table') }, media: <Photo image={heroImage('collection-dining-hero')} alt={b.stone.alt} className={fill} sizes="(min-width: 48rem) 66vw, 100vw" /> },
  ];
}

function PieceIndex({ pieces }: { pieces: readonly PieceCard[] }) {
  return (
    <Section aria-labelledby="a-index" className="w-full gap-6 px-4 pb-24 pt-24 md:px-8">
      <View className="gap-3 md:flex-row md:items-end md:justify-between">
        <H2 id="a-index" className={`${display} my-0 text-3xl font-black leading-none md:text-5xl`}>{copy.indexHeading}</H2>
        <P className={`font-sans my-0 max-w-sm text-base text-text-muted`}>{copy.indexBody}</P>
      </View>
      <View className="border-b border-border">
        {pieces.map((piece, i) => (
          <Link key={piece.handle} href={links.product(piece.handle)}>
            <View className="group flex-row items-center gap-4 border-t border-border py-3 hover:bg-surface-raised md:gap-8 md:py-4">
              <Text className={`font-mono hidden w-8 text-sm text-text-muted md:flex md:pl-2`}>{String(i + 1).padStart(2, '0')}</Text>
              <View className={`${i === 0 ? 'w-28 md:w-56' : 'w-20 md:w-28'} aspect-[4/5] shrink-0`}><Packshot piece={piece} sizes={i === 0 ? '(min-width: 48rem) 224px, 112px' : '(min-width: 48rem) 112px, 80px'} /></View>
              <View className="min-w-0 flex-1 gap-1 md:flex-row md:items-baseline md:gap-8">
                <Text className={`${wide} text-lg font-bold leading-tight group-hover:underline md:w-2/5 ${i === 0 ? 'md:text-3xl' : 'md:text-2xl'}`}>{piece.title}</Text>
                <Text className={`font-mono text-xs text-text-muted md:w-1/5 md:text-sm`}>{piece.collection}</Text>
                <View className="hidden md:flex md:w-1/5"><ClothChips cloths={piece.cloths} /></View>
                {piece.dimensionsMm ? <Text className={`font-mono hidden whitespace-nowrap text-xs text-text-muted lg:flex`}>{formatDimensions(piece.dimensionsMm)}</Text> : null}
              </View>
              <SpecPrice money={piece.price} from className="w-24 text-right text-sm md:w-32 md:pr-2 md:text-base" />
            </View>
          </Link>
        ))}
      </View>
    </Section>
  );
}

function Service({ collections }: { collections: readonly { name: string; slug: string }[] }) {
  return (
    <Section aria-labelledby="a-service" className="w-full px-4 pb-24 md:px-8">
      <View className="relative">
        <ImageReveal className="aspect-[4/5] w-full md:aspect-[21/9]">
          <Photo image={heroImage('showroom-hero')} alt={copy.serviceImageAlt} className="h-full w-full bg-surface-sunken" sizes="100vw" />
        </ImageReveal>
        <View {...floated} className="relative z-10 mx-4 -mt-16 gap-3 bg-surface-raised p-5 md:absolute md:bottom-8 md:left-8 md:m-0 md:max-w-md md:p-8">
          <H2 id="a-service" className={`${display} my-0 text-2xl font-black leading-none md:text-4xl`}>{copy.serviceHeading}</H2>
          <P className={`font-sans my-0 text-base leading-relaxed text-text-muted`}>{copy.serviceBody}</P>
          <View className="border-t border-border pt-2">
            {collections.map(({ name, slug }) => (
              <Link key={slug} href={links.collection(slug)}>
                <Text className={`font-sans min-h-11 py-2.5 text-base font-semibold text-accent underline`}>{copy.collectionLink(name)}</Text>
              </Link>
            ))}
          </View>
        </View>
      </View>
    </Section>
  );
}

/** Direction A home: cover, the book, B1, the six pieces, delivery. One orchestrated entrance: B1's reveal. */
export function SampleBookHome({ pages, pieces, collections }: { pages: Pages; pieces: readonly PieceCard[]; collections: readonly { name: string; slug: string }[] }) {
  return (
    <Main className="w-full">
      <Cover pages={pages} />
      <Book pages={pages} />
      <View className="w-full gap-6 px-4 md:px-8">
        <H2 id="a-b1" className={`${display} my-0 text-3xl font-black leading-none md:text-5xl`}>{copy.bentoHeading}</H2>
        <SampleBento register="B1" labelledBy="a-b1" modules={bentoModules()} />
      </View>
      <PieceIndex pieces={pieces} />
      <Service collections={collections} />
    </Main>
  );
}

