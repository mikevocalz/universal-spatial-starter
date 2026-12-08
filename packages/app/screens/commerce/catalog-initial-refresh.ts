'use client';
import { useCallback, useRef } from 'react';

type Schedule = (request: object, load: () => void) => (() => void) | undefined;

/** Seeded HTML paints first. Only the same initial web request waits for idle;
 * a filter or reload starts immediately and cancels stale work. */
export function useCatalogInitialRefresh(initial: object | undefined): Schedule {
  const seed = useRef(initial);
  return useCallback((request, load) => {
    if (request !== seed.current) { load(); return undefined; }
    let idle: number | undefined;
    const timer = setTimeout(() => {
      if (typeof globalThis.requestIdleCallback === 'function') {
        idle = globalThis.requestIdleCallback(load, { timeout: 1500 });
      } else {
        load();
      }
    }, 2500);
    return () => {
      clearTimeout(timer);
      if (idle !== undefined) globalThis.cancelIdleCallback(idle);
    };
  }, []);
}
