'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { useInstanceStore, useStore } from '@acme/ui';
import { SharedElementSource } from '@acme/ui/motion-recipes';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, P, Pressable, ScrollView, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { fetchPage } from '../../content/load';
import { contentOrigin } from '../../content/origin';
import { SectionList } from '../../content/PageSections';
import { photoSource } from '../../content/photo-source';
import { BookHeading, BookSkeleton, ClothChips, display, isMaterialId, materialOf, Packshot, Price, reading, spec, StorefrontState, swatchOf, useOnline } from '../../storefront/book/parts';
import { commerceClient } from '../../storefront/bag';
import { readCollection, type CollectionLoad, type CollectionPiece, type CollectionView } from '../../storefront/collection';
import { formatDimensions } from '../../storefront/dimensions';
import { MATERIALS, type MaterialId } from '../../storefront/materials';
import { MATERIAL_PARAM } from '../../storefront/product-detail';
import { fill, plural } from '../../storefront/copy-model';
import { useCopy } from '../../storefront/storefront-copy';

// A collection landing (/collections/[slug]) in the Sample book (R13, critic
// round 1 change 3): the room with the collection's name crossing it, the B2
// bento from the Payload page (BentoGrid through SectionList), then the
// pieces as book rows, one per piece with its cloths, size and price, never a
// 4-up card grid. `?material=` narrows the rows and is kept in the URL.

const web = Platform.OS === 'web';
const surface = web ? 'web' : 'app';

function readHere(handle: string): Promise<CollectionLoad> {
  return readCollection(handle, {
    collection: async (h) => (await commerceClient()).collections.byHandle(h),
    products: async (id) => (await commerceClient()).products.inCollection(id),
    page: (slug) => fetchPage(contentOrigin(), slug, surface, (input, init) => fetch(input, { ...init, credentials: 'omit' })),
    online: () => (web && typeof navigator !== 'undefined' ? navigator.onLine !== false : true),
  }, surface);
}

/**
 * The landing's data. With `initial` (the web server read it) nothing is
 * fetched until the shopper retries; a retry that fails keeps what is shown.
 */
function useCollection(handle: string, initial: CollectionLoad | undefined) {
  const store = useInstanceStore<{ load: CollectionLoad; attempt: number }>(() => ({ load: initial ?? { state: 'loading' }, attempt: initial ? -1 : 0 }));
  const load = useStore(store, (s) => s.load);
  const attempt = useStore(store, (s) => s.attempt);
  useEffect(() => {
    if (attempt < 0) return;
    let live = true;
    void readHere(handle).then((next) => {
      if (live) store.setState((s) => ({ load: next.state !== 'ready' && s.load.state === 'ready' ? s.load : next }));
    });
    return () => {
      live = false;
    };
  }, [attempt, handle, store]);
  return { load, retry: () => store.setState((s) => ({ load: s.load.state === 'ready' ? s.load : { state: 'loading' }, attempt: Math.max(0, s.attempt) + 1 })) };
}

/** `?material=` on web: read after hydration, written with replaceState. The app keeps it in the screen. */
function useMaterialFilter(valid: readonly MaterialId[]) {
  const store = useInstanceStore<{ material: MaterialId | null }>(() => ({ material: null }));
  const material = useStore(store, (s) => s.material);
  const key = valid.join(',');
  useEffect(() => {
    if (!web) return;
    const value = new URLSearchParams(window.location.search).get(MATERIAL_PARAM);
    if (isMaterialId(value) && key.split(',').includes(value)) store.setState({ material: value });
  }, [store, key]);
  const set = (next: MaterialId | null) => {
    store.setState({ material: next });
    if (!web) return;
    const url = new URL(window.location.href);
    if (next) url.searchParams.set(MATERIAL_PARAM, next);
    else url.searchParams.delete(MATERIAL_PARAM);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  };
  return [material, set] as const;
}

function Hero({ collection, materials }: { collection: CollectionView; materials: number }) {
  const copy = useCopy('collection');
  const { hero } = collection;
  return (
    <View className="relative w-full">
      {hero?.image ? (
        <Photo image={photoSource(hero.image)} alt={hero.image.alt} className="aspect-[3/2] w-full bg-surface-sunken md:aspect-[21/9]" sizes="100vw" priority />
      ) : (
        <View className="aspect-[3/1] w-full bg-surface-sunken" />
      )}
      {/* The title card crosses the photograph's lower edge. */}
      <View className="relative z-10 mx-4 -mt-12 max-w-2xl gap-4 bg-surface-raised p-5 md:mx-10 md:-mt-32 md:p-8">
        <View className="flex-row flex-wrap gap-x-6 gap-y-1">
          <Text className={`${spec} text-xs`}>{plural(collection.pieceCount, copy.pieceCountOne, copy.pieceCountMany)}</Text>
          {materials ? <Text className={`${spec} text-xs`}>{plural(materials, copy.materialCountOne, copy.materialCountMany)}</Text> : null}
        </View>
        <H1 id="collection-title" className={`${display} my-0 text-4xl font-black leading-[0.95] md:text-6xl`}>{collection.title}</H1>
        {hero?.note ? <P className={`${reading} my-0 max-w-content-measure text-base leading-relaxed md:text-lg`}>{hero.note}</P> : null}
      </View>
    </View>
  );
}

function ClothFilter({ cloths, value, onChange }: { cloths: readonly MaterialId[]; value: MaterialId | null; onChange: (next: MaterialId | null) => void }) {
  const copy = useCopy('collection');
  const tab = (on: boolean) => `min-h-12 shrink-0 flex-row items-center gap-2 border p-1 pr-3 focus-visible:outline-2 focus-visible:outline-focus ${on ? 'border-text bg-surface-raised' : 'border-border hover:bg-surface-raised'}`;
  return (
    <View role="radiogroup" aria-label={copy.filterLabel}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 md:mx-0" contentContainerClassName="gap-2 px-4 md:px-0">
        <Pressable role="radio" aria-checked={value === null} onPress={() => onChange(null)} className={tab(value === null)}>
          <Text className={`${reading} pl-2 text-sm ${value === null ? 'font-bold' : ''}`}>{copy.filterAll}</Text>
        </Pressable>
        {cloths.map((id) => (
          <Pressable key={id} role="radio" aria-checked={value === id} aria-label={materialOf(id)?.name} onPress={() => onChange(value === id ? null : id)} className={tab(value === id)}>
            <View className="size-10 overflow-hidden"><Photo image={swatchOf(id)} alt="" className="h-full w-full" sizes="40px" /></View>
            <Text className={`${reading} text-sm ${value === id ? 'font-bold' : ''}`}>{materialOf(id)?.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function PieceRow({ piece, index, material }: { piece: CollectionPiece; index: number; material: MaterialId | null }) {
  const href = `/products/${encodeURIComponent(piece.handle)}${material ? `?${MATERIAL_PARAM}=${material}` : ''}`;
  const lead = index === 0;
  return (
    <Link href={href}>
      <View role="listitem" className="group flex-row items-center gap-4 border-t border-border py-4 hover:bg-surface-raised md:gap-8">
        <Text className={`${spec} hidden w-8 text-sm md:flex md:pl-2`}>{String(index + 1).padStart(2, '0')}</Text>
        <View className={`${lead ? 'w-28 md:w-48' : 'w-20 md:w-28'} shrink-0`}>
          <SharedElementSource id={piece.handle} className="w-full">
            <Packshot image={piece.packshot} cloth={piece.cloths[0]} alt={piece.title} sizes={lead ? '(min-width: 48rem) 192px, 112px' : '(min-width: 48rem) 112px, 80px'} />
          </SharedElementSource>
        </View>
        <View className="min-w-0 flex-1 gap-2 md:flex-row md:items-center md:gap-8">
          <Text className={`${display} text-lg font-black leading-tight group-hover:underline md:w-2/5 ${lead ? 'md:text-3xl' : 'md:text-2xl'}`}>{piece.title}</Text>
          <View className="md:w-1/4"><ClothChips cloths={piece.cloths} /></View>
          {piece.dimensionsMm ? <Text className={`${spec} hidden whitespace-nowrap text-xs lg:flex`}>{formatDimensions(piece.dimensionsMm)}</Text> : null}
        </View>
        <View className="w-28 md:w-36 md:pr-2">
          <Price money={piece.priceFrom} from align="right" size="text-sm md:text-base" />
        </View>
      </View>
    </Link>
  );
}

function CollectionBody({ collection }: { collection: CollectionView }) {
  const copy = useCopy('collection');
  const cloths = MATERIALS.map((m) => m.id).filter((id) => collection.pieces.some((p) => p.cloths.includes(id)));
  const [material, setMaterial] = useMaterialFilter(cloths);
  const pieces = material ? collection.pieces.filter((p) => p.cloths.includes(material)) : collection.pieces;
  const clothName = materialOf(material)?.name.toLowerCase() ?? '';
  return (
    <View className="w-full pb-24">
      <Hero collection={collection} materials={cloths.length} />
      <View className="w-full max-w-content-wide gap-20 self-center px-4 pt-16 md:px-10">
        <SectionList sections={collection.sections} />
        <Section aria-labelledby="collection-pieces" className="gap-6">
          <BookHeading id="collection-pieces">{fill(copy.listHeading, { collection: collection.title })}</BookHeading>
          {collection.pieces.length === 0 ? (
            <StorefrontState kind="empty" emptyHeading={copy.emptyHeading} emptyBody={copy.emptyBody} emptyAction={{ label: copy.emptyAction, href: '/shop' }} />
          ) : (
            <>
              {cloths.length > 1 ? <ClothFilter cloths={cloths} value={material} onChange={setMaterial} /> : null}
              <H2 aria-live="polite" className={`${spec} my-0 text-sm`}>{material ? fill(copy.showing, { cloth: clothName }) : plural(pieces.length, copy.pieceCountOne, copy.pieceCountMany)}</H2>
              {pieces.length === 0 ? (
                <Text className={`${reading} border-t border-border py-6 text-base`}>{fill(copy.filterEmpty, { collection: collection.title, cloth: clothName })}</Text>
              ) : (
                <View role="list" className="border-b border-border">
                  {pieces.map((piece, i) => <PieceRow key={piece.handle} piece={piece} index={i} material={material} />)}
                </View>
              )}
            </>
          )}
        </Section>
      </View>
    </View>
  );
}

export function CollectionScreen({ handle, initial }: { handle: string; initial?: CollectionLoad }) {
  const { load, retry } = useCollection(handle, initial);
  const online = useOnline();
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {load.state === 'ready' ? <CollectionBody collection={load.value} /> : null}
      {load.state === 'loading' ? <BookSkeleton variant="collection" /> : null}
      {load.state === 'missing' ? <StorefrontState kind="not-found" /> : null}
      {load.state === 'error' ? <StorefrontState kind={online ? 'error' : 'offline'} onRetry={retry} /> : null}
      {load.state === 'offline' ? <StorefrontState kind="offline" onRetry={retry} /> : null}
    </StorefrontPage>
  );
}
