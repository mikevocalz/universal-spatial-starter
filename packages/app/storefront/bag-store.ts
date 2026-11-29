import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PendingMerge } from '../account/guest-bag-merge.ts';
import { MAX_QUANTITY, lineKey, type BagLineInput } from './quote.ts';

interface BagState {
  readonly lines: readonly BagLineInput[];
  add: (slug: string, material: string) => void;
  remove: (slug: string, material: string) => void;
  setQuantity: (slug: string, material: string, quantity: number) => void;
  /**
   * Whose bag the lines are: `null` for a guest bag, otherwise the id of the
   * signed-in person whose account bag the guest lines merged into
   * (account/guest-bag-merge.ts). Only a guest bag is ever posted to the
   * merge endpoint, so the same lines are never added twice.
   */
  readonly owner: string | null;
  /** A merge started but not confirmed: its Idempotency-Key, kept across reloads. */
  readonly pendingMerge: PendingMerge | null;
  setPendingMerge: (pending: PendingMerge | null) => void;
  /** After a merge: the lines become the account bag the server answered with. */
  adoptAccountBag: (owner: string, lines: readonly BagLineInput[]) => void;
  /** Empties the bag and makes it a guest bag again (sign-out). */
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
 * The bag holds choices only (piece, material, quantity). The server prices
 * them through `quoteBag`. On web it survives a reload for the tab's session;
 * native persistence (MMKV) arrives with the real bag in M5.
 */
export const useBagStore = create<BagState>()(
  persist(
    (set) => ({
      lines: [],
      owner: null,
      pendingMerge: null,
      setPendingMerge: (pendingMerge) => set({ pendingMerge }),
      adoptAccountBag: (owner, lines) => set({ owner, lines: [...lines], pendingMerge: null }),
      clear: () => set({ lines: [], owner: null, pendingMerge: null }),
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
