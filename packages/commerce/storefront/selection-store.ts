// The variant a shopper has picked, per product, shared by the product page,
// the configurator and AR placement (Prompt 3, M6). The product page writes
// it when a fabric changes; the 3D views read it, so moving between them
// keeps the pick, and a change made in one shows in the others with no
// reload or refetch. It holds Medusa ids and option values only: price and
// stock are read from the product Medusa returned, never stored here.
import { createStore } from 'zustand/vanilla';

export interface SelectedVariant {
  /** Medusa variant id. */
  readonly variantId: string;
  /** Option id to value, as Medusa returns them on the variant. */
  readonly options: Readonly<Record<string, string>>;
  /** The variant's option value ids (`optval_…`), for matching material mappings. */
  readonly optionValueIds: readonly string[];
}

export interface SelectionState {
  /** By Medusa product handle. */
  readonly byHandle: Readonly<Record<string, SelectedVariant>>;
  select(handle: string, variant: SelectedVariant): void;
  clear(handle: string): void;
}

/** At most this many products are remembered; the oldest pick is dropped first. */
const MAX_REMEMBERED = 40;

export const selectionStore = createStore<SelectionState>()((set) => ({
  byHandle: {},
  select: (handle, variant) =>
    set((state) => {
      const current = state.byHandle[handle];
      if (current && current.variantId === variant.variantId) return state;
      const rest = Object.entries(state.byHandle).filter(([key]) => key !== handle);
      const kept = rest.slice(Math.max(0, rest.length - (MAX_REMEMBERED - 1)));
      return { byHandle: { ...Object.fromEntries(kept), [handle]: variant } };
    }),
  clear: (handle) =>
    set((state) => {
      if (!(handle in state.byHandle)) return state;
      const { [handle]: _dropped, ...rest } = state.byHandle;
      return { byHandle: rest };
    }),
}));

/** The variant picked for a product, as mapping input (`VariantOptionsLike`). */
export function selectedVariantOptions(variant: SelectedVariant | undefined): { options: { id: string; value: string }[] } | null {
  if (!variant) return null;
  return {
    options: [...variant.optionValueIds.map((id) => ({ id, value: '' })), ...Object.values(variant.options).map((value) => ({ id: '', value }))],
  };
}
