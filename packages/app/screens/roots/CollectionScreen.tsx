'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { useInstanceStore, useStore } from '@acme/ui';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { fetchPage } from '../../content/load';
import { contentOrigin } from '../../content/origin';
import { SectionList } from '../../content/PageSections';
import { photoSource } from '../../content/photo-source';
import { PageSkeleton } from '../../content/states';
import { entryPath } from '../../navigation/registry';
import { commerceClient } from '../../storefront/bag';
import { readCollection, type CollectionLoad, type CollectionView } from '../../storefront/collection';
import { collectionCopy } from '../../storefront/copy/collection';
import { formatMoney } from '../../storefront/money';

// A collection landing (/collections/[slug], prompt §2.1 step 3). The layout
// is deliberately plain: the chosen ATELIER direction restyles it, and B2
// (the collection hero with the designer note as the dominant module) comes
// from the Payload page's bento through SectionList. Structure references:
// In Common With "Strata" (name and piece count over the room photograph)
// and Palmer Dinnerware (packshots on one ground), docs/evidence/REDESIGN/REFERENCES.md.

const action =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const surface = Platform.OS === 'web' ? 'web' : 'app';

function readHere(handle: string): Promise<CollectionLoad> {
  return readCollection(handle, {
    collection: async (h) => (await commerceClient()).collections.byHandle(h),
    products: async (id) => (await commerceClient()).products.inCollection(id),
    page: (slug) => fetchPage(contentOrigin(), slug, surface, (input, init) => fetch(input, { ...init, credentials: 'omit' })),
    online: () => (Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.onLine !== false : true),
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

function Notice({ id, heading, body, children }: { id: string; heading: string; body: string; children: React.ReactNode }) {
  return (
    <Section aria-labelledby={id} className="w-full max-w-content-measure gap-4 self-center px-4 pt-12 md:px-10">
      <H2 id={id} className="my-0 font-display text-2xl font-semibold text-text">{heading}</H2>
      <P className="my-0 font-sans text-lg text-text-muted">{body}</P>
      {children}
    </Section>
  );
}

function ShopLink() {
  return (
    <Link href={entryPath('shop')}>
      <View className={action}>
        <Text className="font-sans text-base font-semibold text-on-cta">{collectionCopy.backToShop}</Text>
      </View>
    </Link>
  );
}

function Retry({ onRetry }: { onRetry: () => void }) {
  return (
    <Pressable role="button" onPress={onRetry} className={action}>
      <Text className="font-sans text-base font-semibold text-on-cta">{collectionCopy.retry}</Text>
    </Pressable>
  );
}

function CollectionBody({ collection }: { collection: CollectionView }) {
  const { hero } = collection;
  return (
    <View className="w-full pb-24">
      {hero?.image ? (
        <Photo image={photoSource(hero.image)} alt={hero.image.alt} className="aspect-[4/5] w-full bg-surface-sunken sm:aspect-[16/9]" sizes="100vw" priority />
      ) : null}
      <View className="w-full max-w-content-wide gap-16 self-center px-4 pt-8 md:px-10">
        <Section aria-labelledby="collection-title" className="max-w-content-measure gap-4">
          <H1 id="collection-title" className="my-0 font-display text-4xl font-bold leading-none text-text md:text-6xl">{collection.title}</H1>
          <Text className="font-sans text-base tabular-nums text-text-muted">{collectionCopy.pieceCount(collection.pieceCount)}</Text>
          {hero?.note ? (
            <View className="gap-2 border-t border-border pt-4">
              <Text className="font-sans text-sm font-semibold text-text">{collectionCopy.noteLabel}</Text>
              <P className="my-0 font-sans text-lg leading-relaxed text-text">{hero.note}</P>
            </View>
          ) : null}
          {hero?.action ? (
            <Link href={hero.action.href}>
              <View className={action}>
                <Text className="font-sans text-base font-semibold text-on-cta">{hero.action.label}</Text>
              </View>
            </Link>
          ) : null}
        </Section>

        <SectionList sections={collection.sections} />

        <Section aria-labelledby="collection-pieces" className="gap-6">
          <H2 id="collection-pieces" className="my-0 border-t border-border pt-5 font-display text-2xl font-semibold text-text">{collectionCopy.piecesHeading}</H2>
          {collection.pieces.length === 0 ? (
            <View className="max-w-content-measure gap-4">
              <Text className="font-display text-xl font-semibold text-text">{collectionCopy.emptyHeading}</Text>
              <P className="my-0 font-sans text-lg text-text-muted">{collectionCopy.emptyBody}</P>
              <ShopLink />
            </View>
          ) : (
            <View className="gap-y-8 sm:-mx-3 sm:flex-row sm:flex-wrap">
              {collection.pieces.map((piece) => (
                <View key={piece.handle} className="sm:w-1/2 sm:px-3 lg:w-1/3">
                  <Link href={`/products/${encodeURIComponent(piece.handle)}`}>
                    <View className="group gap-3">
                      {piece.image ? (
                        <Photo image={photoSource(piece.image)} alt={piece.image.alt || piece.title} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 30vw, (min-width: 40rem) 48vw, 100vw" />
                      ) : (
                        <View className="aspect-[4/5] w-full bg-surface-sunken" />
                      )}
                      <Text className="font-display text-xl font-semibold leading-tight text-text group-hover:underline">{piece.title}</Text>
                      <Text className="font-sans text-sm tabular-nums lining-nums text-text">
                        {piece.priceFrom ? `${collectionCopy.fromPrefix} ${formatMoney(piece.priceFrom)}` : collectionCopy.priceMissing}
                      </Text>
                    </View>
                  </Link>
                </View>
              ))}
            </View>
          )}
        </Section>
      </View>
    </View>
  );
}

export function CollectionScreen({ handle, initial }: { handle: string; initial?: CollectionLoad }) {
  const { load, retry } = useCollection(handle, initial);
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {load.state === 'ready' ? <CollectionBody collection={load.value} /> : null}
      {load.state === 'loading' ? <View accessibilityLabel={collectionCopy.loading}><PageSkeleton /></View> : null}
      {load.state === 'missing' ? (
        <Notice id="collection-missing" heading={collectionCopy.missingHeading} body={collectionCopy.missingBody}><ShopLink /></Notice>
      ) : null}
      {load.state === 'error' ? (
        <Notice id="collection-error" heading={collectionCopy.errorHeading} body={collectionCopy.errorBody}><Retry onRetry={retry} /></Notice>
      ) : null}
      {load.state === 'offline' ? (
        <Notice id="collection-offline" heading={collectionCopy.offlineHeading} body={collectionCopy.offlineBody}><Retry onRetry={retry} /></Notice>
      ) : null}
    </StorefrontPage>
  );
}
