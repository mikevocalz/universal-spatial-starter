'use client';
import { useEffect } from 'react';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import type { Load } from './load';

/**
 * A screen's content read. With `initial` (the web server already read it)
 * nothing is fetched; otherwise `read` runs on mount and on `retry`. A failed
 * read never replaces content the screen already shows.
 */
export function useLoad<T>(initial: Load<T> | undefined, read: () => Promise<Load<T>>): { load: Load<T>; retry: () => void } {
  const store = useInstanceStore<{ load: Load<T>; attempt: number }>(() => ({ load: initial ?? { state: 'loading' }, attempt: initial ? -1 : 0 }));
  const load = useStore(store, (s) => s.load);
  const attempt = useStore(store, (s) => s.attempt);
  useEffect(() => {
    if (attempt < 0) return;
    let live = true;
    void read().then((next) => {
      if (!live) return;
      store.setState((s) => ({ load: next.state === 'error' && s.load.state === 'ready' ? s.load : next }));
    });
    return () => {
      live = false;
    };
    // `read` is recreated each render; a new attempt is what starts a read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, store]);
  return { load, retry: () => store.setState((s) => ({ load: { state: 'loading' }, attempt: Math.max(0, s.attempt) + 1 })) };
}
