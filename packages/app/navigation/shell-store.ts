import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface ShellState {
  /** The modal drawer is open. */
  readonly menuOpen: boolean;
  /** Desktop web: the drawer stays open beside the content. Remembered per browser. */
  readonly pinned: boolean;
  /** From the last confirmed auth response; never persisted. */
  readonly signedIn: boolean;
  setSignedIn: (signedIn: boolean) => void;
  setMenuOpen: (open: boolean) => void;
  setPinned: (pinned: boolean) => void;
}

const localStore = () => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

/**
 * The shell's own state: whether the drawer is open and, on desktop web,
 * pinned. One store above every navigator, so folding, rotating or resizing
 * never resets it. Only `pinned` persists; a reload never reopens a modal.
 */
export const useShellStore = create<ShellState>()(
  persist(
    (set) => ({
      menuOpen: false,
      pinned: false,
      signedIn: false,
      setSignedIn: (signedIn) => set({ signedIn }),
      setMenuOpen: (menuOpen) => set({ menuOpen }),
      setPinned: (pinned) => set({ pinned }),
    }),
    {
      name: 'atelier-shell',
      storage: createJSONStorage(() => localStore() ?? { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }),
      partialize: (state) => ({ pinned: state.pinned }),
      skipHydration: true,
    },
  ),
);
