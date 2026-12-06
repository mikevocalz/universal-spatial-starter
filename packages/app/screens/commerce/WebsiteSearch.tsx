'use client';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { Button, Form, H1, H2, Input, Link, NativeDialog, Paragraph, Section, Text, View } from '@acme/ui/html/elements';
import { Search, X } from '@acme/ui/icons';
import { lockPageScroll } from '@acme/ui/modal-scroll-lock';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import type { ProductDetail } from '../../storefront/product-detail';
const CatalogResults = lazy(() => import('./CatalogSection').then(m => ({ default: m.CatalogSection })));
const SearchMatches = lazy(() => import('./SearchMatches').then(m => ({ default: m.SearchMatches })));

const suggestions = ['Lounge chair', 'Dining table', 'Sofa', 'Pendant', 'Bookcase', 'Outdoor'];
const resultHref = (query: string) => '/search?q=' + encodeURIComponent(query.trim());
const heading = 'mb-3 font-sans text-xs font-semibold uppercase tracking-wide text-text-muted';
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function SearchSurface({ onClose, brand, utilities }: { onClose?: () => void; brand?: ReactNode; utilities?: ReactNode }) {
  const field = useRef<HTMLInputElement>(null);
  const store = useInstanceStore(() => ({ query: '', term: '', items: [] as ProductDetail[], failed: false }));
  const { query, term, items, failed } = useStore(store, state => state);
  const search = query.trim();
  useLayoutEffect(() => {
    if (onClose) field.current?.focus({ preventScroll: true });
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
    <View className="mx-auto flex h-16 w-full max-w-[96rem] items-center gap-4 px-4 md:h-24 md:gap-8 md:px-10">
      <Form role="search" action="/search" method="get" className="flex min-w-0 flex-1 items-center gap-2">
        <Button type="submit" aria-label="Submit search" className={'grid size-11 shrink-0 place-items-center text-text ' + focusRing}><Search size={21}/></Button>
        <Input ref={field} type="search" name="q" aria-label="Search furniture" placeholder="Start typing to search" autoComplete="off" maxLength={120} required minLength={2}
          className="h-12 min-w-0 flex-1 bg-transparent font-sans text-base text-text outline-none placeholder:text-text-muted"
          value={query} onChange={event => store.setState({ query: event.target.value })} />
      </Form>
      {brand ? <View className="hidden shrink-0 md:block">{brand}</View> : null}
      {utilities ? <View className="hidden min-w-0 flex-1 items-center justify-end md:flex">{utilities}</View> : null}
      {onClose ? <Button type="button" aria-label="Close search" onClick={onClose} className={'grid size-11 shrink-0 place-items-center rounded-control text-text hover:bg-surface-raised ' + focusRing}><X size={22}/></Button> : null}
    </View>
    <View className="border-t border-border bg-bg">
      <View className="mx-auto grid w-full max-w-[96rem] md:grid-cols-[minmax(14rem,26%)_1fr]">
        <Section aria-label="Suggested searches" className="bg-surface-raised px-5 py-5 md:px-10 md:py-8">
          <H2 className={heading}>Suggested searches</H2>
          <View className="flex flex-wrap gap-x-5 md:flex-col md:items-start">
            {suggestions.map(word => <Link key={word} href={resultHref(word)} className={'inline-flex min-h-11 items-center font-sans text-sm text-text hover:underline ' + focusRing}>{word}</Link>)}
          </View>
        </Section>
        {search.length >= 2 ? <Section aria-label="Product suggestions" aria-live="polite" className="px-5 py-5 md:px-12 md:py-8">
          <H2 className={heading}>Product suggestions</H2>
          {term !== search ? <Paragraph role="status">Searching…</Paragraph> : failed ? <Paragraph>Suggestions could not load.</Paragraph> : !items.length ? <Paragraph>No matching furniture. Try a product name or a shorter phrase.</Paragraph> :
            <Suspense fallback={<Paragraph>Loading matches…</Paragraph>}><SearchMatches items={items}/></Suspense>}
          <Link href={resultHref(search)} className={'mt-4 inline-flex min-h-11 items-center font-sans text-sm font-semibold text-accent underline underline-offset-4 ' + focusRing}>View all results</Link>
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

const subscribeQuery = (update: () => void) => { window.addEventListener('popstate', update); return () => window.removeEventListener('popstate', update); };
const readQuery = () => (new URLSearchParams(window.location.search).get('q') ?? '').trim().slice(0, 120);

export function WebsiteSearchPage() {
  const query = useSyncExternalStore(subscribeQuery, readQuery, () => '');
  return query ? <Suspense fallback={<Paragraph role="status">Loading results…</Paragraph>}><CatalogResults key={query} resultsQuery={query} title="Search results"/></Suspense> :
    <Section className="w-full bg-surface-sunken text-text"><H1 className="sr-only">Search Atelier</H1><SearchSurface/></Section>;
}
