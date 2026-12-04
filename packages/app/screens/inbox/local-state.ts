'use client';
import { useCallback } from 'react';
import { useInstanceStore, useStore } from '@acme/ui';

type Update<V> = V | ((current: V) => V);

/**
 * A component's own fields in a Zustand instance store (repo rule: state is
 * Zustand, never a bare useState), read whole and written one field at a
 * time. `set(key, value)` takes a value or an updater of the field's current
 * value, the way a React state setter does. Fields never hold functions.
 */
export function useFields<S extends object>(init: () => S): readonly [S, <K extends keyof S>(key: K, value: Update<S[K]>) => void] {
  const store = useInstanceStore(init);
  const state = useStore(store);
  const set = useCallback(
    <K extends keyof S>(key: K, value: Update<S[K]>) => {
      const next = typeof value === 'function' ? (value as (current: S[K]) => S[K])(store.getState()[key]) : value;
      const patch: Partial<S> = {};
      patch[key] = next;
      store.setState(patch);
    },
    [store],
  );
  return [state, set] as const;
}
