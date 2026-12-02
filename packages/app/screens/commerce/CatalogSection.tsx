'use client';
import { lazy, Suspense, useEffect } from 'react';
import { Platform } from 'react-native';
import type { CatalogOrder } from '@acme/commerce/storefront/client';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { Button } from '@acme/ui/Button';
import { LazyEmptyState as EmptyState } from '../../content/lazy-empty-state';
import { LinkButton } from '@acme/ui/LinkButton';
import { SemanticSearchBar } from '@acme/ui/SemanticSearchBar';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { SemanticSelect } from '@acme/ui/SemanticSelect';
import { CHIP_FACE } from '@acme/ui/control-look';
import { H1, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { catalogCopy } from '../../copy/catalog';
import { entryPath } from '../../navigation/registry';
import { commerceClient } from '../../storefront/bag';

const loadGrid = () => import('./CatalogGrid');
const CatalogGrid = lazy(() => loadGrid().then((m) => ({ default: m.CatalogGrid })));

const SORTS: { id: CatalogOrder; title: string }[] = [
  { id: 'newest', title: catalogCopy.sortNewest },
  { id: 'name-asc', title: catalogCopy.sortNameAsc },
  { id: 'name-desc', title: catalogCopy.sortNameDesc },
];
type Filters = { readonly query: string; readonly categoryId: string; readonly order: CatalogOrder };
type Request = { readonly filters: Filters; readonly offset: number };
type PageState = { readonly products: readonly StoreProductWithContent[]; readonly nextOffset: number | null; readonly status: 'loading' | 'ready' | 'error' };
type CatalogState = { draft: string; request: Request; page: PageState; categories: readonly { id: string; name: string }[] };
const INITIAL_FILTERS: Filters = { query: '', categoryId: '', order: 'newest' };
const INITIAL_PAGE: PageState = { products: [], nextOffset: null, status: 'loading' };

/** A category filter: the kit chip, pressed while it is the active filter. */
function Choice({ title, active, onPress }: { title: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable role="button" aria-pressed={active} onPress={onPress} className={`${CHIP_FACE.base} ${active ? CHIP_FACE.selected : CHIP_FACE.rest}`}>
      <Text className={`${CHIP_FACE.label} ${active ? 'font-semibold' : ''}`}>{title}</Text>
    </Pressable>
  );
}

export function CatalogSection({ title = 'Shop' }: { title?: string }) {
  const store = useInstanceStore<CatalogState>(() => ({ draft: '', request: { filters: INITIAL_FILTERS, offset: 0 }, page: INITIAL_PAGE, categories: [] }));
  const draft = useStore(store, (s) => s.draft);
  const request = useStore(store, (s) => s.request);
  const page = useStore(store, (s) => s.page);
  const categories = useStore(store, (s) => s.categories);
  const { filters } = request;
  const filtered = !!(filters.query || filters.categoryId);

  useEffect(() => {
    // Start the list's module with the first request instead of after it.
    void loadGrid().catch(() => { /* The lazy import retries and reports its own failure. */ });
    let current = true;
    void commerceClient().then((client) => client.products.categories()).then(
      (next) => { if (current) store.setState({ categories: next }); },
      () => { /* Category availability cannot hide the catalog. */ },
    );
    return () => { current = false; };
  }, [store]);

  useEffect(() => {
    let current = true;
    const { filters: { query, categoryId, order }, offset } = request;
    void commerceClient().then((client) => client.products.list({ query, categoryId, order, offset })).then(
      ({ products, nextOffset }) => {
        if (current) store.setState(({ page: previous }) => {
          const entries = new Map((offset === 0 ? products : [...previous.products, ...products]).map((product) => [product.id, product]));
          return { page: { products: [...entries.values()], nextOffset, status: 'ready' } };
        });
      },
      () => { if (current) store.setState(({ page: previous }) => ({ page: { ...previous, status: 'error' } })); },
    );
    return () => { current = false; };
  }, [request, store]);

  function apply(change: Partial<Filters>) {
    store.setState({ page: INITIAL_PAGE, request: { filters: { ...filters, ...change }, offset: 0 } });
  }
  function fetchPage(offset: number) {
    store.setState(({ page: previous }) => ({ page: { ...previous, status: 'loading' }, request: { filters, offset } }));
  }
  const search = () => apply({ query: draft.trim() });

  return (
    <Section aria-labelledby="catalog-title" className="w-full max-w-content-wide gap-5 self-center px-4 pb-16 pt-8 md:px-10">
      {Platform.OS === 'web' ? <H1 id="catalog-title" className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{title}</H1> : <Text id="catalog-title" accessibilityRole="header" className="font-display text-3xl font-semibold text-text">{title}</Text>}
      <View className="flex-row items-center gap-3">
        <SemanticSearchBar
          fill
          aria-label={catalogCopy.searchLabel}
          placeholder={catalogCopy.searchLabel}
          value={draft}
          onChangeText={(next) => store.setState({ draft: next })}
          onSubmit={search}
        />
        <Button variant="outline" title={catalogCopy.searchAction} onPress={search} />
      </View>
      <View className="gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        {categories.length > 0 ? (
          <View role="group" aria-label={catalogCopy.categoryLabel} className="min-w-0 flex-row flex-wrap gap-2 lg:flex-1">
            <Choice title={catalogCopy.allCategories} active={!filters.categoryId} onPress={() => apply({ categoryId: '' })} />
            {categories.map(({ id, name }) => <Choice key={id} title={name} active={filters.categoryId === id} onPress={() => apply({ categoryId: id })} />)}
          </View>
        ) : null}
        <View className="w-full max-w-44 lg:shrink-0">
          <SemanticSelect skin="semantic" label={catalogCopy.sortLabel} value={filters.order}
            options={SORTS.map(({ id, title: label }) => ({ value: id, label }))}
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
      {page.status === 'loading' ? <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.loading}</P> : null}
      {page.status === 'ready' && page.products.length === 0 ? (
        <View accessibilityLiveRegion="polite">
          {filtered ? (
            <EmptyState
              titleLevel={2}
              motif="empty"
              title={catalogCopy.noMatchHeading}
              description={catalogCopy.noMatchBody}
              action={<Button variant="outline" title={catalogCopy.clearFilters} onPress={() => { store.setState({ draft: '' }); apply({ query: '', categoryId: '' }); }} />}
            />
          ) : (
            <EmptyState
              titleLevel={2}
              motif="empty"
              title={catalogCopy.emptyHeading}
              description={catalogCopy.emptyBody}
              action={<LinkButton variant="outline" href={entryPath('showroom')} title={catalogCopy.emptyAction} />}
            />
          )}
        </View>
      ) : null}
      {page.status === 'error' ? (
        <View className="gap-3">
          <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.failed}</P>
          <Button variant="outline" title={catalogCopy.retry} onPress={() => fetchPage(request.offset)} className="self-start" />
        </View>
      ) : null}
      {page.status === 'ready' && page.nextOffset !== null
        ? <Button variant="outline" title={catalogCopy.more} onPress={() => fetchPage(page.nextOffset ?? 0)} className="self-start" />
        : null}
    </Section>
  );
}
