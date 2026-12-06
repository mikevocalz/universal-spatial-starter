'use client';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Button, Form, H1, H2, Input, Link, NativeDialog, Paragraph, Section, Text, View } from '@acme/ui/html/elements';
import { Search, X } from '@acme/ui/icons';
import { lockPageScroll } from '@acme/ui/modal-scroll-lock';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import type { ProductDetail } from '../../storefront/product-detail';
const CatalogResults = lazy(() => import('./CatalogSection').then(m => ({ default: m.CatalogSection })));
const SearchMatches = lazy(() => import('./SearchMatches').then(m => ({ default: m.SearchMatches })));

const suggestions = ['Lounge chair', 'Dining table', 'Sofa', 'Pendant', 'Bookcase', 'Outdoor'];
const resultHref = (query: string) => '/search?q=' + encodeURIComponent(query.trim());
const heading = 'mb-4 font-sans text-sm font-semibold uppercase tracking-wide text-text-muted';
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function SearchSurface({ onClose, brand, utilities }: { onClose?: () => void; brand?: ReactNode; utilities?: ReactNode }) {
  const field = useRef<HTMLInputElement>(null);
  const store = useInstanceStore(() => ({
    query: onClose && typeof window !== 'undefined' && window.location.pathname === '/search'
      ? (new URLSearchParams(window.location.search).get('q') ?? '').slice(0, 120) : '',
    term: '', items: [] as ProductDetail[], failed: false,
  }));
  const { query, term, items, failed } = useStore(store, state => state);
  const search = query.trim();
  useLayoutEffect(() => {
    if (onClose) {
      field.current?.focus({ preventScroll: true });
      field.current?.select();
    }
    if (field.current?.value) store.setState({ query: field.current.value });
  }, [store, onClose]);
  useEffect(() => {
    if (search.length < 2) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const { catalogPage } = await import('../../storefront/shop-catalog');
        const result = await catalogPage({ query: search, order: 'relevance', offset: 0 }, 'web');
        if (live) store.setState({ term: search, items: result.products.slice(0, 4), failed: false });
      } catch {
        if (live) store.setState({ term: search, items: [], failed: true });
      }
    }, 200);
    return () => { live = false; clearTimeout(timer); };
  }, [search, store]);
  return <>
    <View className="sticky top-0 z-10 mx-auto flex w-full max-w-[90rem] items-center gap-2 bg-surface-sunken px-4 py-4 sm:px-6 md:gap-8 md:px-10 md:py-6">
      <Form role="search" action="/search" method="get" className="flex min-w-0 flex-1 items-center gap-1 rounded-control border border-border bg-bg px-1 focus-within:border-accent md:px-3">
        <Button type="submit" aria-label="Submit search" className={'grid size-11 shrink-0 place-items-center text-text ' + focusRing}><Search size={21}/></Button>
        <Input ref={field} type="search" name="q" aria-label="Search furniture" placeholder="Start typing to search" autoComplete="off" enterKeyHint="search" maxLength={120} required minLength={2}
          className="h-12 min-w-0 flex-1 bg-transparent font-sans text-lg md:h-14 text-text outline-none placeholder:text-text-muted [&::-webkit-search-cancel-button]:appearance-none"
          value={query} onChange={event => store.setState({ query: event.target.value })} />
        {query ? <Button type="button" aria-label="Clear search" onClick={() => { store.setState({ query: '' }); field.current?.focus(); }} className={'grid size-11 shrink-0 place-items-center text-text-muted ' + focusRing}><X size={18}/></Button> : null}
      </Form>
      {brand ? <View className="hidden shrink-0 md:block">{brand}</View> : null}
      {utilities ? <View className="hidden min-w-0 flex-1 items-center justify-end md:flex">{utilities}</View> : null}
      {onClose ? <Button type="button" aria-label="Close search" onClick={onClose} className={'grid size-11 shrink-0 place-items-center rounded-control text-text hover:bg-surface-raised ' + focusRing}><X size={22}/></Button> : null}
    </View>
    <View className="border-t border-border bg-bg">
      <View className="mx-auto grid w-full max-w-[90rem] md:grid-cols-[minmax(16rem,28%)_1fr]">
        <Section aria-label="Suggested searches" className="bg-surface-raised px-5 py-6 sm:px-6 md:px-10 md:py-8">
          <H2 className={heading}>Suggested searches</H2>
          <View className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3 md:flex md:flex-col md:items-start">
            {suggestions.map(word => <Link key={word} href={resultHref(word)} className={'inline-flex min-h-11 items-center font-sans text-base text-text hover:underline ' + focusRing}>{word}</Link>)}
          </View>
        </Section>
        {search.length >= 2 ? <Section aria-label="Product suggestions" aria-live="polite" className="px-5 py-6 sm:px-6 md:px-12 md:py-8">
          <View className="mb-4 flex items-center justify-between gap-4 md:mb-0">
            <H2 className="font-sans text-sm font-semibold uppercase tracking-wide text-text-muted md:mb-4">Product suggestions</H2>
            <Link href={resultHref(search)} className={'inline-flex min-h-11 items-center font-sans text-sm font-semibold text-accent underline md:hidden ' + focusRing}>View all results</Link>
          </View>
          {term !== search ? <Paragraph role="status">Searching…</Paragraph> : failed ? <Paragraph>Suggestions could not load.</Paragraph> : !items.length ? <Paragraph>No matching furniture. Try a product name or a shorter phrase.</Paragraph> :
            <Suspense fallback={<Paragraph>Loading matches…</Paragraph>}><SearchMatches items={items}/></Suspense>}
          <Link href={resultHref(search)} className={'mt-5 hidden min-h-11 md:inline-flex items-center font-sans text-base font-semibold text-accent underline underline-offset-4 ' + focusRing}>View all results</Link>
        </Section> : null}
      </View>
    </View>
  </>;
}

export function WebsiteSearchDialog({ onClose, brand, utilities }: { onClose: () => void; brand?: ReactNode; utilities?: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const opener = document.activeElement;
    el.showModal();
    const unlock = lockPageScroll();
    el.querySelector('input')?.focus({ preventScroll: true });
    return () => { el.close(); unlock(); if (opener instanceof HTMLElement) opener.focus({ preventScroll: true }); };
  }, []);
  return <NativeDialog ref={dialog} onKeyDown={event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
  }} aria-label="Search Atelier" onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && link.getAttribute('target') !== '_blank') onClose();
      else if (event.target === dialog.current && event.clientY > event.currentTarget.getBoundingClientRect().bottom) onClose();
    }}
    className="fixed inset-x-0 top-0 bottom-auto m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto border-0 bg-surface-sunken p-0 text-text shadow-card backdrop:bg-black/60">
    <SearchSurface onClose={onClose} brand={brand} utilities={utilities}/>
  </NativeDialog>;
}

function updateResultsUrl(query: string) {
  const url = new URL(window.location.href);
  if (query) url.searchParams.set('q', query);
  else url.searchParams.delete('q');
  window.history.replaceState(window.history.state, '', url);
}

export function WebsiteSearchPage() {
  const entry = useInstanceStore<{ query: string | null }>(() => ({ query: null }));
  const query = useStore(entry, state => state.query);
  useLayoutEffect(() => {
    const readLocation = () => entry.setState({ query: (new URLSearchParams(window.location.search).get('q') ?? '').trim().slice(0, 120) });
    readLocation();
    window.addEventListener('popstate', readLocation);
    return () => window.removeEventListener('popstate', readLocation);
  }, [entry]);
  return query ? <Suspense fallback={<Paragraph role="status">Loading results…</Paragraph>}><CatalogResults key={query} resultsQuery={query} onResultsQueryChange={updateResultsUrl} title="Search results"/></Suspense> :
    <Section className="w-full bg-surface-sunken text-text"><H1 className="sr-only">Search Atelier</H1><SearchSurface/></Section>;
}
