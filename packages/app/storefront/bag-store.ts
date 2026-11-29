import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MAX_QUANTITY, lineKey, type BagLineInput } from './quote.ts';

interface BagState {
  readonly lines: readonly BagLineInput[];
  add: (slug: string, material: string) => void;
  remove: (slug: string, material: string) => void;
  setQuantity: (slug: string, material: string, quantity: number) => void;
}

const sessionStore = () => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

/**
 * The bag holds choices only (piece, material, quantity). The server prices
 * them through `quoteBag`. On web it survives a reload for the tab's session;
 * native persistence (MMKV) arrives with the real bag in M5.
 */
export const useBagStore = create<BagState>()(
  persist(
    (set) => ({
      lines: [],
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

/**
 * Whether the session bag has been read back on this client. The server
 * render cannot know what is in the bag, so the bag screen shows its loading
 * skeleton until this turns true, and only then the empty state.
 */
export const useBagHydration = create<{ hydrated: boolean }>(() => ({ hydrated: false }));

