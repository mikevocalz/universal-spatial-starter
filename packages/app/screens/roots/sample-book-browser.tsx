'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import type { Material, MaterialId } from '../../storefront/materials';
import type { HomeStore } from './SampleBook';
import { isMaterialId } from './sample-book-material';

const MATERIAL_PARAM = 'material';

/** `?material=` on web, read after hydration and written with replaceState. */
export function useUrlMaterial(store: HomeStore, materials: readonly Material[]) {
  const valid = materials.map(({ id }) => id).join(',');
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get(MATERIAL_PARAM);
    if (isMaterialId(value) && valid.split(',').includes(value)) store.setState({ material: value, active: value });
  }, [store, valid]);
}

export function writeUrl(material: MaterialId | null) {
  const url = new URL(window.location.href);
  if (material) url.searchParams.set(MATERIAL_PARAM, material);
  else url.searchParams.delete(MATERIAL_PARAM);
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

/** On web, the row crossing the middle of the window is the active one. */
export function useCentredRow(onRow: (id: MaterialId) => void) {
  const list = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const node = list.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const desktop = window.matchMedia('(min-width: 64rem)');
    let observer: IntersectionObserver | undefined;
    const sync = () => {
      observer?.disconnect();
      if (!desktop.matches) return;
      // Percent root margins resolve against width, even on the vertical
      // edges. Use height to keep a real center band on wide desktops.
      const inset = Math.floor(window.innerHeight * 0.45);
      observer = new IntersectionObserver((entries) => {
        const id = entries.find((entry) => entry.isIntersecting)?.target.getAttribute('data-row');
        if (isMaterialId(id)) onRow(id);
      }, { rootMargin: `-${inset}px 0px` });
      node.querySelectorAll('[data-row]').forEach(row => observer?.observe(row));
    };
    sync();
    window.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('resize', sync);
      observer?.disconnect();
    };
  }, [onRow]);
  return list;
}

/**
 * Every material, close up (critic round 1, change 2). Rows run the full
 * width. On a wide window the plate (the cloth with its piece) sticks on the
 * left and overlaps the left edge of the row in the middle of the window, so
 * it crosses the row it belongs to and no column stands empty. On a phone the
 * active row carries the plate inline.
 */
export function LazyBookPlate({ children }: { children: ReactNode }) {
  const node = useRef<HTMLElement | null>(null);
  const store = useInstanceStore(() => ({ mounted: false }));
  const mounted = useStore(store, (state) => state.mounted);
  useEffect(() => {
    if (mounted || !node.current) return;
    const show = () => store.setState({ mounted: true });
    if (typeof IntersectionObserver === 'undefined') {
      show();
      return;
    }
    // Chrome's built-in lazy window lets several large swatches compete with
    // the cover. Start each plate just before it comes into view instead.
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      show();
    }, { rootMargin: '280px 0px' });
    observer.observe(node.current);
    return () => observer.disconnect();
  }, [mounted, store]);
  return (
    <View ref={node as never} className="w-full max-w-sm lg:hidden">
      {mounted ? children : <View aria-hidden className="w-full">
        <View className="aspect-square w-[84%] rounded-surface bg-surface-sunken" />
        <View className="w-full pb-[18%]" />
      </View>}
    </View>
  );
}
