'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Button, H2, Header, Link, Section, View } from '@acme/ui/html/elements';
import { ChevronLeft, ChevronRight } from '@acme/ui/icons';
import { useWebLanguage } from '@acme/app/screens/shell/use-web-language';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';

export function JournalShelf({ children }: { children: ReactNode }) {
  const { language } = useWebLanguage();
  const copy = language === 'es'
    ? { title: 'De la Revista Atelier', all: 'Todos los artículos', prev: 'Artículo anterior', next: 'Artículo siguiente', region: 'Artículos de la revista' }
    : { title: 'From the Atelier Journal', all: 'All stories', prev: 'Previous story', next: 'Next story', region: 'Journal stories' };
  const rail = useRef<HTMLDivElement>(null);
  const store = useInstanceStore(() => ({ previous: false, next: false }));
  const { previous, next } = useStore(store);
  useEffect(() => {
    const node = rail.current;
    if (!node) return;
    const sync = () => store.setState({ previous: node.scrollLeft > 2, next: node.scrollLeft + node.clientWidth < node.scrollWidth - 2 });
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    node.addEventListener('scroll', sync, { passive: true });
    sync();
    return () => { observer.disconnect(); node.removeEventListener('scroll', sync); };
  }, [store]);
  function advance(direction: number) {
    const node = rail.current;
    if (!node) return;
    const item = node.firstElementChild;
    const step = (item?.getBoundingClientRect().width ?? node.clientWidth) + parseFloat(getComputedStyle(node).columnGap || '0');
    node.scrollBy({ left: direction * step, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  const button = 'flex h-11 w-11 items-center justify-center rounded-control border border-border text-text disabled:opacity-35 focus-visible:outline-focus';
  return <Section {...{ lang: language }} aria-labelledby="home-journal-title" className="mx-auto w-full max-w-content-wide border-t border-border px-4 py-12 md:px-10 md:py-16">
    <Header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <H2 id="home-journal-title" className="my-0 font-display text-3xl font-semibold text-text md:text-5xl">{copy.title}</H2>
      <View className="flex items-center gap-2">
        <Link href="/blog" className="mr-2 flex min-h-11 items-center font-sans font-semibold text-accent underline underline-offset-4">{copy.all}</Link>
        <Button type="button" aria-label={copy.prev} aria-controls="home-journal-rail" disabled={!previous} onClick={() => advance(-1)} className={button}><ChevronLeft size={24}/></Button>
        <Button type="button" aria-label={copy.next} aria-controls="home-journal-rail" disabled={!next} onClick={() => advance(1)} className={button}><ChevronRight size={24}/></Button>
      </View>
    </Header>
    <View ref={rail} id="home-journal-rail" aria-label={copy.region} role="region" tabIndex={0} className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-4 md:gap-7">{children}</View>
  </Section>;
}
