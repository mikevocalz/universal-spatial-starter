'use client';
import { lazy, Suspense, useEffect } from 'react';
import { Platform } from 'react-native';
import type { CatalogOrder, CatalogSearchMode, CatalogSearchOrder } from '@acme/commerce/storefront/client';
import { SearchBar } from '@acme/ui/SearchBar';
import type { ProductDetail } from '../../storefront/product-detail';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { FixedSemanticSelect } from '@acme/ui/FixedSemanticSelect';
import { H1, P, Section, Text, View } from '@acme/ui/tw';
import { catalogCopy } from '../../copy/catalog';
import { CatalogCategoryChips, CatalogFeedback } from './catalog-feedback-entry';

const loadGrid = () => import('./CatalogGrid');
const CatalogGrid = lazy(() => loadGrid().then((m) => ({ default: m.CatalogGrid })));

const SORTS: { id: CatalogOrder; title: string }[] = [
  { id: 'newest', title: catalogCopy.sortNewest },
  { id: 'name-asc', title: catalogCopy.sortNameAsc },
  { id: 'name-desc', title: catalogCopy.sortNameDesc },
];
type Filters = { readonly query: string; readonly categoryId: string; readonly order: CatalogSearchOrder };
type Request = { readonly filters: Filters; readonly offset: number };
type PageState = { readonly products: readonly ProductDetail[]; readonly nextOffset: number | null; readonly mode?: CatalogSearchMode | undefined; readonly status: 'loading' | 'ready' | 'error' };
type CatalogState = { draft: string; request: Request; page: PageState; categories: readonly { id: string; name: string }[] };
const INITIAL_FILTERS: Filters = { query: '', categoryId: '', order: 'newest' };
const INITIAL_PAGE: PageState = { products: [], nextOffset: null, status: 'loading' };

export function CatalogSection({ title = 'Shop', defaultOrder = 'newest' }: { title?: string; defaultOrder?: CatalogOrder | 'relevance' }) {
  const browseOrder = defaultOrder === 'relevance' ? 'newest' : defaultOrder;
  const store = useInstanceStore<CatalogState>(() => ({ draft: '', request: { filters: { ...INITIAL_FILTERS, order: browseOrder }, offset: 0 }, page: INITIAL_PAGE, categories: [] }));
  const draft = useStore(store, (s) => s.draft);
  const request = useStore(store, (s) => s.request);
  const page = useStore(store, (s) => s.page);
  const categories = useStore(store, (s) => s.categories);
  const { filters } = request;
  const filtered = !!(filters.query || filters.categoryId);
  const shortQuery = draft.trim().length === 1;

  useEffect(() => {
    // Start the list's module with the first request instead of after it.
    void loadGrid().catch(() => { /* The lazy import retries and reports its own failure. */ });
    let current = true;
    void import('../../storefront/shop-catalog').then(({ catalogCategories }) => catalogCategories()).then(
      (next) => { if (current) store.setState({ categories: next }); },
      () => { /* Category availability cannot hide the catalog. */ },
    );
    return () => { current = false; };
  }, [store]);

  useEffect(() => {
    let current = true;
    const { filters: { categoryId }, offset } = request;
    const surface = Platform.OS === 'web' ? 'web' : 'app';
    void import('../../storefront/shop-catalog').then(({ catalogPage }) =>
      catalogPage({ ...request.filters, offset }, surface),
    ).then(
      ({ products, nextOffset, mode }) => {
        if (current && store.getState().request === request && mode && offset === 0) {
          void import('@acme/analytics/client').then(({ analytics }) => {
            if (current && store.getState().request === request) {
              analytics.capture('product_searched', { result_count: products.length, filtered: !!categoryId, engine: mode });
            }
          }).catch(() => { /* Search does not depend on analytics. */ });
        }
        if (current && store.getState().request === request) store.setState(({ page: previous }) => {
          const entries = new Map((offset === 0 ? products : [...previous.products, ...products]).map((product) => [product.content.handle, product]));
          return { page: { products: [...entries.values()], nextOffset, mode, status: 'ready' } };
        });
      },
      () => { if (current && store.getState().request === request) store.setState(({ page: previous }) => ({ page: { ...previous, status: 'error' } })); },
    );
    return () => { current = false; };
  }, [request, store]);

  function apply(change: Partial<Filters>) {
    store.setState({ page: INITIAL_PAGE, request: { filters: { ...filters, ...change }, offset: 0 } });
  }
  function fetchPage(offset: number) {
    store.setState(({ page: previous }) => ({ page: { ...previous, status: 'loading' }, request: { filters, offset } }));
  }
  const search = () => {
    const query = draft.trim();
    if (query.length === 1) return;
    if (query !== filters.query || page.status === 'error') apply({ query, ...(query && !filters.query ? { order: 'relevance' } : {}) });
  };
  const sortOptions: { id: CatalogSearchOrder; title: string }[] = filters.query ? [{ id: 'relevance', title: catalogCopy.sortRelevance }, ...SORTS] : SORTS;
  // Search-as-you-type uses the same URL-safe input, filter controls and result
  // cards on web and native. A submit clears the timer by updating the query.
  useEffect(() => {
    const query = draft.trim();
    if (query.length === 1 || query === filters.query) return;
    const timer = setTimeout(() => {
      const next = store.getState().request.filters;
      if (next.query !== query) store.setState({ page: INITIAL_PAGE, request: { filters: { ...next, query, ...(query && !next.query ? { order: 'relevance' } : {}) }, offset: 0 } });
    }, 360);
    return () => clearTimeout(timer);
  }, [draft, filters.query, store]);

  return (
    <Section aria-labelledby="catalog-title" className="w-full max-w-content-wide gap-5 self-center px-4 pb-16 pt-8 md:px-10">
      {Platform.OS === 'web' ? <H1 id="catalog-title" className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{title}</H1> : <Text id="catalog-title" accessibilityRole="header" className="font-display text-3xl font-semibold text-text">{title}</Text>}
      <SearchBar
        aria-label={catalogCopy.searchLabel}
        placeholder={catalogCopy.searchLabel}
        value={draft}
        maxLength={120}
        onChangeText={(next) => {
          store.setState({ draft: next.slice(0, 120) });
          if (next.trim().length < 2 && filters.query) apply({ query: '', order: browseOrder });
        }}
        onSubmit={search}
      />
      <View className="gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        {categories.length > 0 ? (
          <Suspense fallback={null}>
            <CatalogCategoryChips categories={categories} selected={filters.categoryId} onSelect={(categoryId) => apply({ categoryId })} />
          </Suspense>
        ) : null}
        <View className="w-full max-w-44 lg:shrink-0">
          <FixedSemanticSelect label={catalogCopy.sortLabel} value={filters.order}
            options={sortOptions.map(({ id, title: label }) => ({ value: id, label }))}
            onValueChange={(value) => {
              const sort = sortOptions.find(({ id }) => id === value);
              if (sort && sort.id !== filters.order) apply({ order: sort.id });
            }}
          />
        </View>
      </View>
      {page.products.length > 0 ? (
        <Suspense fallback={null}><CatalogGrid products={page.products} /></Suspense>
      ) : null}
      {shortQuery ? <P role="status" accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.minimumQuery}</P> : null}
      {page.status === 'ready' && page.mode === 'postgres' ? (
        <P role="status" accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.basicSearch}</P>
      ) : null}
      {page.status === 'ready' && filters.query && page.products.length > 0 ? (
        <P role="status" accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.resultCount(page.products.length)}</P>
      ) : null}
      {page.status === 'loading' ? <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.loading}</P> : null}
      {page.status === 'error' || (page.status === 'ready' && (page.products.length === 0 || page.nextOffset !== null)) ? (
        <Suspense fallback={null}>
          <CatalogFeedback status={page.status} hasProducts={page.products.length > 0} filtered={filtered} nextOffset={page.nextOffset}
            onClear={() => { store.setState({ draft: '' }); apply({ query: '', categoryId: '', order: browseOrder }); }}
            onRetry={() => fetchPage(request.offset)} onMore={fetchPage} />
        </Suspense>
      ) : null}
    </Section>
  );
}
