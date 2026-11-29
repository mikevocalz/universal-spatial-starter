// A minimal observable store (getState / setState / subscribe), the subset
// of zustand's vanilla store this package uses. The web runtime chunk is
// loaded from the root layout, and a module it shares with a route's own
// first-load JS (as zustand is shared with the shell's stores) makes the
// bundler split that route's chunks; owning these thirty lines keeps the
// runtime chunk self-contained (docs/analytics/posthog.md, "Bundle cost").

export interface Store<T> {
  getState(): T;
  setState(partial: Partial<T> | ((state: T) => Partial<T>)): void;
  /** Called after every change with the new and previous state. Returns an unsubscribe. */
  subscribe(listener: (state: T, previous: T) => void): () => void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<(state: T, previous: T) => void>();
  return {
    getState: () => state,
    setState(partial) {
      const patch = typeof partial === 'function' ? partial(state) : partial;
      if (Object.entries(patch).every(([key, value]) => Object.is(state[key as keyof T], value))) return;
      const previous = state;
      state = { ...state, ...patch };
      for (const listener of listeners) listener(state, previous);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
