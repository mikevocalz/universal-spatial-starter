'use client';
import { useEffect } from 'react';
import { useBagStore } from './bag-store.ts';
import { bagCopy } from './copy/bag.ts';

/**
 * The bag hooks the shell needs, kept apart from `parts.tsx` so the header
 * badge does not pull product cards, photos and swatches into every route.
 */

/** Rehydrates the session bag once on the client; the server render is always empty. */
export function useHydratedBag() {
  useEffect(() => {
    void useBagStore.persist.rehydrate();
  }, []);
  return useBagStore((s) => s.lines);
}

export function useBagCount(): number {
  const lines = useHydratedBag();
  return lines.reduce((n, l) => n + l.quantity, 0);
}

/** "1 piece", "3 pieces". */
export const pieceCount = (n: number) => (n === 1 ? bagCopy.countOne : bagCopy.countMany(n));
