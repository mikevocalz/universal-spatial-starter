'use client';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False in server HTML and during hydration, true after. A veil must not be
 * in the server HTML: if the script never runs, the picture stays visible.
 */
export const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
