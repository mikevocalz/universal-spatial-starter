'use client';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { CatalogOrder } from '@acme/commerce/storefront/client';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
<<<<<<< ours
import { SemanticSelect } from '@acme/ui/SemanticSelect';
=======
import { PlainSelect } from '@acme/ui/PlainSelect';
import { SharedElementSource } from '@acme/ui/motion-recipes';
import { Photo } from '@acme/ui/Photo';
import { StorefrontMediaMotion } from '../StorefrontMediaMotion';
>>>>>>> theirs
import { H1, P, Pressable, Section, Text, TextInput, View } from '@acme/ui/tw';
import { commerceClient } from '../../storefront/bag';

const loadGrid = () => import('./CatalogGrid');
const CatalogGrid = lazy(() => loadGrid().then((m) => ({ default: m.CatalogGrid })));

const SORTS: { id: CatalogOrder; title: string }[] = [
  { id: 'newest', title: 'Newest' },
  { id: 'name-asc', title: 'Name A–Z' },
  { id: 'name-desc', title: 'Name Z–A' },
];
const CONTROL = 'min-h-11 justify-center self-start border border-border px-4 focus-visible:outline-2 focus-visible:outline-focus';
type Filters = { readonly query: string; readonly categoryId: string; readonly order: CatalogOrder };
type Request = { readonly filters: Filters; readonly offset: number };
type PageState = { readonly products: readonly StoreProductWithContent[]; readonly nextOffset: number | null; readonly status: 'loading' | 'ready' | 'error' };
const INITIAL_FILTERS: Filters = { query: '', categoryId: '', order: 'newest' };
const INITIAL_PAGE: PageState = { products: [], nextOffset: null, status: 'loading' };

function Choice({ title, active, onPress }: { title: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable role="button" aria-pressed={active} onPress={onPress} className={`${CONTROL} ${active ? 'bg-text' : 'bg-bg'}`}>
      <Text className={`font-sans text-sm font-semibold ${active ? 'text-bg' : 'text-text'}`}>{title}</Text>
    </Pressable>
  );
}

<<<<<<< ours
=======
function CatalogCard({ product }: { product: StoreProductWithContent }) {
  const { content, priceFrom } = productDetail(product, Platform.OS === 'web' ? 'web' : 'app');
  const image = content.gallery[0];
  return (
    <View role="listitem" className={Platform.OS === 'web' ? "w-full min-w-0" : "w-full md:w-[47%] xl:w-[30%]"}>
      <Link href={`/products/${encodeURIComponent(product.handle)}`} aria-label={content.title} className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
        <View className="gap-2">
          {image ? (
            <SharedElementSource id={product.handle} className="w-full">
              <StorefrontMediaMotion mode="card">
                <Photo
                  image={photoSource(image)}
                  alt={image.alt}
                  className="aspect-[4/5] w-full bg-surface-sunken"
                  sizes="(min-width: 80rem) 30vw, (min-width: 36rem) 45vw, 95vw"
                />
              </StorefrontMediaMotion>
            </SharedElementSource>
          ) : (
            <View className="min-h-24 w-full items-center justify-center bg-surface-sunken md:aspect-[4/5]">
              <Text className="font-sans text-sm text-text-muted">No photo available</Text>
            </View>
          )}
          <Text className="font-display text-lg font-semibold text-text">{content.title}</Text>
          {priceFrom ? <Text className="font-sans text-base tabular-nums text-text-muted">From {formatMoney(priceFrom)}</Text> : null}
        </View>
      </Link>
    </View>
  );
}

>>>>>>> theirs
export function CatalogSection({ title = 'Shop' }: { title?: string }) {
  const [draft, setDraft] = useState('');
  const [request, setRequest] = useState<Request>({ filters: INITIAL_FILTERS, offset: 0 });
  const [page, setPage] = useState<PageState>(INITIAL_PAGE);
  const [categories, setCategories] = useState<readonly { id: string; name: string }[]>([]);
  const { filters } = request;

  useEffect(() => {
    // Start the list's module with the first request instead of after it.
    void loadGrid().catch(() => { /* The lazy import retries and reports its own failure. */ });
    let current = true;
    void commerceClient().then((client) => client.products.categories()).then(
      (next) => { if (current) setCategories(next); },
      () => { /* Category availability cannot hide the catalog. */ },
    );
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    const { filters: { query, categoryId, order }, offset } = request;
    void commerceClient().then((client) => client.products.list({ query, categoryId, order, offset })).then(
      ({ products, nextOffset }) => {
        if (current) setPage((previous) => {
          const entries = new Map((offset === 0 ? products : [...previous.products, ...products]).map((product) => [product.id, product]));
          return { products: [...entries.values()], nextOffset, status: 'ready' };
        });
      },
      () => { if (current) setPage((previous) => ({ ...previous, status: 'error' })); },
    );
    return () => { current = false; };
  }, [request]);

  function apply(change: Partial<Filters>) {
    setPage(INITIAL_PAGE);
    setRequest({ filters: { ...filters, ...change }, offset: 0 });
  }
  function fetchPage(offset: number) {
    setPage((previous) => ({ ...previous, status: 'loading' }));
    setRequest({ filters, offset });
  }

  return (
    <Section aria-labelledby="catalog-title" className="w-full max-w-content-wide gap-5 self-center px-4 pb-16 pt-8 md:px-10">
      {Platform.OS === 'web' ? <H1 id="catalog-title" className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{title}</H1> : <Text id="catalog-title" accessibilityRole="header" className="font-display text-3xl font-semibold text-text">{title}</Text>}
      <View className="flex-row items-center gap-3">
        <TextInput
          aria-label="Search furniture"
          keyboardType="web-search"
          maxLength={120}
          placeholder="Search furniture"
          returnKeyType="search"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => apply({ query: draft.trim() })}
          className="min-h-11 flex-1 border border-border bg-bg px-4 font-sans text-base text-text focus-visible:outline-2 focus-visible:outline-focus"
        />
        <Pressable role="button" onPress={() => apply({ query: draft.trim() })} className={`${CONTROL} bg-cta`}>
          <Text className="font-sans text-sm font-semibold text-on-cta">Search</Text>
        </Pressable>
      </View>
      <View className="gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        {categories.length > 0 ? (
          <View accessibilityLabel="Filter by category" className="min-w-0 flex-row flex-wrap gap-2 lg:flex-1">
            <Choice title="All furniture" active={!filters.categoryId} onPress={() => apply({ categoryId: '' })} />
            {categories.map(({ id, name }) => <Choice key={id} title={name} active={filters.categoryId === id} onPress={() => apply({ categoryId: id })} />)}
          </View>
        ) : null}
        <View className="w-full max-w-44 lg:shrink-0">
          <SemanticSelect skin="semantic" label="Sort by" value={filters.order}
            options={SORTS.map(({ id, title }) => ({ value: id, label: title }))}
            onValueChange={(value) => {
              const sort = SORTS.find(({ id }) => id === value);
              if (sort && sort.id !== filters.order) apply({ order: sort.id });
            }}
          />
        </View>
      </View>
      {page.products.length > 0 ? (
        <Suspense fallback={null}><CatalogGrid products={page.products} /></Suspense>
      ) : null}
      {page.status === 'loading' ? <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">Loading furniture…</P> : null}
      {page.status === 'ready' && page.products.length === 0 ? (
        <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">
          {filters.query || filters.categoryId ? 'No furniture matches. Try another search or category.' : 'No furniture is available yet.'}
        </P>
      ) : null}
      {page.status === 'error' ? (
        <View className="gap-3">
          <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">Couldn’t load furniture. Please try again.</P>
          <Choice title="Try again" active={false} onPress={() => fetchPage(request.offset)} />
        </View>
      ) : null}
      {page.status === 'ready' && page.nextOffset !== null
        ? <Choice title="Show more furniture" active={false} onPress={() => fetchPage(page.nextOffset ?? 0)} />
        : null}
    </Section>
  );
}
