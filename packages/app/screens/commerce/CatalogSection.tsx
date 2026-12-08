'use client';
import { lazy, Suspense, useEffect, useId, useRef } from 'react';
import { Platform } from 'react-native';
import type { CatalogOrder, CatalogSearchMode, CatalogSearchOrder } from '@acme/commerce/storefront/client';
import { Columns2, LayoutGrid, Settings2, ArrowRight, X } from '@acme/ui/icons';
import { SearchBar } from '@acme/ui/SearchBar';
import type { ProductDetail } from '../../storefront/product-detail';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { FixedSemanticSelect } from '@acme/ui/FixedSemanticSelect';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { catalogCopyFor } from '../../copy/storefront-interface-localized';
import { useStorefrontLanguage } from '../roots/use-storefront-language';
import { CatalogFeedback } from './catalog-feedback-entry';

const FilterDialog = lazy(() => import('./CatalogFilterSheet'));
const loadGrid = () => import('./CatalogGrid');
const CatalogGrid = lazy(() => loadGrid().then((m) => ({ default: m.CatalogGrid })));

type Filters = { readonly query: string; readonly categoryId: string; readonly order: CatalogSearchOrder };
type Request = { readonly filters: Filters; readonly offset: number };
type PageState = { readonly total?: number | undefined; readonly products: readonly ProductDetail[]; readonly nextOffset: number | null; readonly mode?: CatalogSearchMode | undefined; readonly status: 'loading' | 'ready' | 'error' };
type CatalogState = { spacious: boolean; filtersOpen: boolean; draft: string; request: Request; page: PageState; categoriesLoading: boolean; categoryAttempt: number; categories: readonly { id: string; name: string }[] };
const INITIAL_FILTERS: Filters = { query: '', categoryId: '', order: 'newest' };
const INITIAL_PAGE: PageState = { products: [], nextOffset: null, status: 'loading' };

function orderForQuery(query: string, previous: Filters, browseOrder: CatalogOrder): CatalogSearchOrder {
  if (!query && previous.order === 'relevance') return browseOrder;
  if (query && !previous.query && previous.order === browseOrder) return 'relevance';
  return previous.order;
}

export type CatalogInitial = Pick<PageState, 'products' | 'nextOffset' | 'total'> & Pick<CatalogState, 'categories'>;

export function CatalogSection({ title: customTitle, collection, defaultOrder = 'newest', initial, resultsQuery, onResultsQueryChange }: { title?: string; collection?: string; defaultOrder?: CatalogOrder | 'relevance'; initial?: CatalogInitial | undefined; resultsQuery?: string; onResultsQueryChange?: (query: string) => void }) {
  const language = useStorefrontLanguage();
  const catalogCopy = catalogCopyFor(language);
  const discovery = defaultOrder === 'relevance';
  const title = customTitle ?? (discovery ? catalogCopy.searchTitle : catalogCopy.shopTitle);
  const browseOrder = defaultOrder === 'relevance' ? 'newest' : defaultOrder;
  const starter = defaultOrder === 'newest' && !collection && !resultsQuery ? initial : undefined;
  const store = useInstanceStore<CatalogState>(() => ({ spacious: false, filtersOpen: false, draft: resultsQuery ?? '', request: { filters: { ...INITIAL_FILTERS, query: resultsQuery ?? '', order: resultsQuery ? 'relevance' : browseOrder }, offset: 0 }, page: starter ? { ...starter, status: 'ready' } : INITIAL_PAGE, categoriesLoading: !initial?.categories.length, categoryAttempt: 0, categories: initial?.categories ?? [] }));
  const filterTriggerId = useId();
  const spacious = useStore(store, s => s.spacious);
  const filtersOpen = useStore(store, s => s.filtersOpen);
  const draft = useStore(store, (s) => s.draft);
  const request = useStore(store, (s) => s.request);
  // The server gave this exact CMS query's page, including its next offset.
  // Recognize it through Strict Mode replay; any deliberate request is a new object.
  const serverRequest = useRef(starter ? request : undefined);
  const page = useStore(store, (s) => s.page);
  const categories = useStore(store, (s) => s.categories);
  const categoriesLoading = useStore(store, s => s.categoriesLoading);
  const categoryAttempt = useStore(store, s => s.categoryAttempt);
  const { filters } = request;
  const filtered = !!(filters.query || filters.categoryId);
  const shortQuery = draft.trim().length === 1;

  useEffect(() => {
    // Start the list's module with the first request instead of after it.
    void loadGrid().catch(() => { /* The lazy import retries and reports its own failure. */ });
    let current = true;
    if (initial?.categories.length) return;
    void import('../../storefront/shop-catalog').then(({ catalogCategories }) => catalogCategories(collection)).then(
      (next) => { if (current) store.setState({ categories: next, categoriesLoading: false }); },
      () => { if (current) store.setState({ categoriesLoading: false }); },
    );
    return () => { current = false; };
  }, [initial, categoryAttempt, collection, store]);

  useEffect(() => {
    let current = true;
    const { filters: { categoryId }, offset } = request;
    const surface = Platform.OS === 'web' ? 'web' : 'app';
    const load = () => {
      if (!current || store.getState().request !== request) return;
      void import('../../storefront/shop-catalog').then(({ catalogPage }) =>
        catalogPage({ ...request.filters, offset, collection }, surface),
      ).then(
        ({ products, nextOffset, mode, total }) => {
          if (current && store.getState().request === request && mode && offset === 0) {
            void import('@acme/analytics/client').then(({ analytics }) => {
              if (current && store.getState().request === request) {
                analytics.capture('product_searched', { result_count: products.length, filtered: !!categoryId, engine: mode });
              }
            }).catch(() => { /* Search does not depend on analytics. */ });
          }
          if (current && store.getState().request === request) store.setState(({ page: previous }) => {
            const entries = new Map((offset === 0 ? products : [...previous.products, ...products]).map((product) => [product.content.handle, product]));
            return { page: { products: [...entries.values()], nextOffset, mode, total, status: 'ready' } };
          });
        },
        () => { if (current && store.getState().request === request) store.setState(({ page: previous }) => ({ page: { ...previous, status: 'error' } })); },
      );
    };
    if (request === serverRequest.current) {
      // Cached server data paints immediately. Refresh in the background only
      // after the first-screen image work has had time to start.
      let idle: number | undefined;
      const timer = setTimeout(() => {
        if (typeof globalThis.requestIdleCallback === 'function') {
          idle = globalThis.requestIdleCallback(load, { timeout: 1500 });
        } else {
          load();
        }
      }, 2500);
      return () => {
        current = false;
        clearTimeout(timer);
        if (idle !== undefined) globalThis.cancelIdleCallback(idle);
      };
    }
    load();
    return () => { current = false; };
  }, [collection, request, store]);

  function apply(change: Partial<Filters>) {
    store.setState({ page: INITIAL_PAGE, request: { filters: { ...filters, ...change }, offset: 0 } });
  }
  function fetchPage(offset: number) {
    store.setState(({ page: previous }) => ({ page: { ...previous, status: 'loading' }, request: { filters, offset } }));
  }
  const search = () => {
    const query = draft.trim();
    if (query.length === 1) return;
    if (query !== filters.query || page.status === 'error') {
      onResultsQueryChange?.(query);
      apply({ query, order: orderForQuery(query, filters, browseOrder) });
    }
  };
  const sorts: { id: CatalogOrder; title: string }[] = [
    { id: 'newest', title: catalogCopy.sortNewest },
    { id: 'name-asc', title: catalogCopy.sortNameAsc },
    { id: 'name-desc', title: catalogCopy.sortNameDesc },
  ];
  const sortOptions: { id: CatalogSearchOrder; title: string }[] = filters.query ? [{ id: 'relevance', title: catalogCopy.sortRelevance }, ...sorts] : sorts;
  const resultCount = page.total ?? page.products.length;
  const resultUnit = resultCount === 1 ? catalogCopy.resultSingular : catalogCopy.resultPlural;
  // Search-as-you-type uses the same URL-safe input, filter controls and result
  // cards on web and native. A submit clears the timer by updating the query.
  useEffect(() => {
    const query = draft.trim();
    if (query.length === 1 || query === filters.query) return;
    const timer = setTimeout(() => {
      const next = store.getState().request.filters;
      if (next.query !== query) {
        onResultsQueryChange?.(query);
        store.setState({ page: INITIAL_PAGE, request: { filters: { ...next, query, order: orderForQuery(query, next, browseOrder) }, offset: 0 } });
      }
    }, 360);
    return () => clearTimeout(timer);
  }, [draft, filters.query, browseOrder, onResultsQueryChange, store]);

  const field = <SearchBar
    aria-label={catalogCopy.searchLabel}
    placeholder={discovery || resultsQuery ? catalogCopy.searchLabel : catalogCopy.search}
    value={draft}
    maxLength={120}
    onChangeText={next => {
      store.setState({ draft: next.slice(0, 120) });
      if (next.trim().length < 2 && filters.query) {
        onResultsQueryChange?.('');
        apply({ query: '', order: orderForQuery('', filters, browseOrder) });
      }
    }}
    onSubmit={search}
  />;
  function closeFilters() {
    store.setState({ filtersOpen: false });
    if (Platform.OS === 'web') requestAnimationFrame(() => document.getElementById(filterTriggerId)?.focus({ preventScroll: true }));
  }
  const clearFilters = () => apply({ categoryId: '' });
  const clearSearchAndFilters = () => {
    onResultsQueryChange?.('');
    store.setState({ draft: '' });
    apply({ query: '', categoryId: '', order: browseOrder });
  };
  return (
    <Section {...(Platform.OS === 'web' ? { lang: language } : {})} aria-labelledby="catalog-title" className="w-full max-w-content-wide gap-5 self-center px-4 pb-16 pt-8 md:px-10">
      {Platform.OS === 'web' ? <H1 id="catalog-title" className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{resultsQuery !== undefined ? (filters.query ? catalogCopy.searchResultsFor(filters.query) : catalogCopy.results) : title}</H1> : <Text id="catalog-title" accessibilityRole="header" className="font-display text-3xl font-semibold text-text">{title}</Text>}
      {discovery ? <View className="w-full max-w-3xl">{field}</View> : null}
      {discovery ? (
        <View className="gap-6 border-t border-border pt-5 md:flex-row md:items-start md:gap-12">
          {categories.length > 0 ? <View className="gap-2 md:w-56">
            <H2 className="my-0 font-display text-base font-semibold text-text">{catalogCopy.byCategory}</H2>
            <View className="flex-row flex-wrap gap-x-4 md:flex-col">
            {categories.map(category => <Pressable key={category.id} role="button" aria-pressed={filters.categoryId === category.id}
              onPress={() => apply({ categoryId: filters.categoryId === category.id ? '' : category.id })}
              className="min-h-11 flex-row items-center justify-between gap-3 border-b border-border">
              <Text className={filters.categoryId === category.id ? "font-semibold text-accent" : "text-text"}>{category.name}</Text>
              <ArrowRight size={16} className="text-text-muted" aria-hidden />
            </Pressable>)}
            </View>
          </View> : null}
          <View className="min-w-0 flex-1 gap-4">
            <H2 accessibilityLiveRegion="polite" className="my-0 font-display text-xl font-semibold text-text">
              {filters.query ? catalogCopy.resultsFor(filters.query) : filters.categoryId ? categories.find(c => c.id === filters.categoryId)?.name : catalogCopy.explore}
            </H2>
            {page.products.length > 0 ? <Suspense fallback={null}><CatalogGrid copy={catalogCopy} products={filtered ? page.products : page.products.slice(0, 4)} discovery /></Suspense> : null}
          </View>
        </View>
      ) : (
        <>
          <View role="group" aria-label={catalogCopy.tools} className="atelier-catalog-tools w-full min-w-0 flex-row items-center gap-1 border-y border-border py-2 md:gap-3">
            <View className={`atelier-catalog-field min-w-0 flex-1 md:max-w-sm ${draft ? 'has-query' : ''}`}>{field}</View>
            <Pressable id={filterTriggerId} role="button" aria-label={filters.categoryId ? catalogCopy.filtersActive : catalogCopy.filters} aria-expanded={filtersOpen} onPress={() => store.setState({ filtersOpen: true })} className="h-11 min-w-11 shrink-0 flex-row items-center justify-center gap-2 rounded-control bg-cta md:px-4">
              <Settings2 size={18} className="text-on-cta" aria-hidden /><Text className="hidden font-sans font-semibold text-on-cta md:flex">{catalogCopy.filters}{filters.categoryId ? ' (1)' : ''}</Text>
            </Pressable>
            <Pressable role="button" aria-label={catalogCopy.resetFilters} disabled={!filters.categoryId} onPress={clearFilters} className={`atelier-catalog-reset ${filters.categoryId ? 'is-active' : ''} h-11 items-center justify-center`}>
              <View className="atelier-reset-glyph md:hidden"><X size={16} aria-hidden className="text-text"/></View>
              <Text className={`atelier-reset-label ${filters.categoryId ? 'text-text underline' : 'text-text-muted'}`}>{catalogCopy.resetFilters}</Text>
            </Pressable>
            <View className="min-w-7 shrink-0 items-center md:ml-auto">
              <Text accessibilityLiveRegion="polite" aria-label={page.total !== undefined ? page.total + ' ' + resultUnit : undefined} className="font-sans text-xs tabular-nums text-text-muted md:text-sm">{page.status === 'loading' ? '…' : resultCount}<Text className="hidden md:inline">{' ' + resultUnit}</Text></Text>
            </View>
            <View aria-label={catalogCopy.gridView} role="group" className="shrink-0 flex-row items-center">
              {[false, true].map(large => {
                const Icon = large ? Columns2 : LayoutGrid;
                return <Pressable key={String(large)} role="button" aria-label={large ? catalogCopy.gridLarge : catalogCopy.gridCompact} aria-pressed={spacious === large} onPress={() => store.setState({ spacious: large })} className={`atelier-density-choice ${spacious === large ? 'is-selected hidden md:flex bg-surface-raised' : 'flex'} h-11 w-11 items-center justify-center rounded-control`}>
                  <Icon size={20} className="text-text" aria-hidden />
                </Pressable>;
              })}
            </View>
            <View className="shrink-0"><FixedSemanticSelect compact label={catalogCopy.sortLabel} value={filters.order}
              options={sortOptions.map(({ id, title: label }) => ({ value: id, label }))}
              onValueChange={value => { const option = sortOptions.find(item => item.id === value); if (option) apply({ order: option.id }); }} /></View>
          </View>
          {filtersOpen ? <Suspense fallback={null}><FilterDialog
            copy={catalogCopy} selected={filters.categoryId} categories={categories} loading={categoriesLoading}
            onRetry={() => store.setState(s => ({ categoriesLoading: true, categoryAttempt: s.categoryAttempt + 1 }))}
            onClose={closeFilters}
            onApply={categoryId => {
              if (categoryId !== filters.categoryId) apply({ categoryId });
              closeFilters();
            }}
          /></Suspense> : null}
          {page.products.length > 0 ? <Suspense fallback={null}><CatalogGrid copy={catalogCopy} products={page.products} spacious={spacious} /></Suspense> : null}
        </>
      )}
      {shortQuery ? <P role="status" accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.minimumQuery}</P> : null}
      {page.status === 'ready' && page.mode === 'postgres' ? (
        <P role="status" accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.basicSearch}</P>
      ) : null}
      {discovery && page.status === 'ready' && filters.query && page.products.length > 0 ? (
        <P role="status" accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.resultCount(page.products.length)}</P>
      ) : null}
      {page.status === 'loading' ? <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">{catalogCopy.loading}</P> : null}
      {page.status === 'error' || (page.status === 'ready' && (page.products.length === 0 || (page.nextOffset !== null && (!discovery || filtered)))) ? (
        <Suspense fallback={null}>
          <CatalogFeedback copy={catalogCopy} status={page.status} hasProducts={page.products.length > 0} filtered={filtered} nextOffset={page.nextOffset}
            onClear={clearSearchAndFilters}
            onRetry={() => fetchPage(request.offset)} onMore={fetchPage} />
        </Suspense>
      ) : null}
    </Section>
  );
}
