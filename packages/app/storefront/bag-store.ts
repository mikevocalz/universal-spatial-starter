import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MAX_QUANTITY, lineKey, type BagLineInput } from './quote.ts';

interface BagState {
  readonly lines: readonly BagLineInput[];
  add: (slug: string, material: string) => void;
  remove: (slug: string, material: string) => void;
  setQuantity: (slug: string, material: string, quantity: number) => void;
  /** Empties the bag. */
  clear: () => void;
}

const sessionStore = () => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

/**
 * The W1 design directions' bag (web, `labs` flag only). It holds choices
 * only (piece, material, quantity), priced by `quoteBag` from the seed. The
 * storefront's bag is the Medusa cart in ./bag.ts.
 */
export const useBagStore = create<BagState>()(
  persist(
    (set) => ({
      lines: [],
      clear: () => set({ lines: [] }),
      add: (slug, material) =>
        set((s) => {
          const key = lineKey(slug, material);
          const found = s.lines.find((l) => lineKey(l.slug, l.material) === key);
          if (!found) return { lines: [...s.lines, { slug, material, quantity: 1 }] };
          return { lines: s.lines.map((l) => (l === found ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + 1) } : l)) };
        }),
      remove: (slug, material) => set((s) => ({ lines: s.lines.filter((l) => lineKey(l.slug, l.material) !== lineKey(slug, material)) })),
      setQuantity: (slug, material, quantity) =>
        set((s) => ({
          lines: s.lines.map((l) =>
            lineKey(l.slug, l.material) === lineKey(slug, material) ? { ...l, quantity: Math.max(1, Math.min(MAX_QUANTITY, quantity)) } : l,
          ),
        })),
    }),
    {
      name: 'atelier-labs-bag',
      storage: createJSONStorage(() => sessionStore() ?? { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }),
      skipHydration: true,
    },
  ),
);
