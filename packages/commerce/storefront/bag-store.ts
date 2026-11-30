// The bag is a Medusa cart (docs/evidence/M2/DECISIONS.md decision 3). The
// device keeps the cart id and the piece count, so the global action shows a
// count at first paint and a reload or relaunch finds the same bag; the cart
// itself is always read back from Medusa. The id is a guest's credential for
// their cart (M2 decision 11), so native storage is the keychain or keystore.
import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { CommerceClient } from './client.ts';
import { CommerceError, toCommerceError } from './errors.ts';
import type { StoreCart } from './types.ts';

/** The most of one piece a bag line takes; Medusa checks stock on top of it. */
export const MAX_LINE_QUANTITY = 8;

export type BagStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface BagState {
  readonly cartId: string | null;
  /** Pieces in the bag, kept with the id so the badge is right before the cart loads. */
  readonly count: number;
  /** The Medusa customer id whose bag this is, or null for a guest bag. */
  readonly owner: string | null;
  readonly cart: StoreCart | null;
  readonly status: BagStatus;
  /** The last failed change, for the screen to show beside the line it concerns. */
  readonly error: CommerceError | null;
  /** True while a change is in flight; the screens keep showing the last cart. */
  readonly busy: boolean;

  /** Reads the stored cart back from Medusa. A cart Medusa no longer has, or one already ordered, is forgotten. */
  load(): Promise<void>;
  add(variantId: string, quantity?: number): Promise<boolean>;
  setQuantity(lineId: string, quantity: number): Promise<boolean>;
  remove(lineId: string): Promise<boolean>;
  applyPromotion(code: string): Promise<boolean>;
  removePromotion(code: string): Promise<boolean>;
  /** After any checkout call that answers with the cart. */
  replace(cart: StoreCart): void;
  /** Sign-in: the bag Medusa merged the guest bag into (`POST /store/identity/cart`). */
  adopt(cart: StoreCart | null, owner: string): void;
  /** Sign-out or a placed order: the device forgets the cart. */
  forget(): void;
  clearError(): void;
}

export const countPieces = (cart: Pick<StoreCart, 'items'> | null): number => (cart?.items ?? []).reduce((n, item) => n + item.quantity, 0);

export interface BagStoreOptions {
  readonly client: () => Promise<CommerceClient>;
  readonly storage: StateStorage;
  /** Storage key. */
  readonly name?: string;
}

export function createBagStore({ client, storage, name = 'atelier-bag' }: BagStoreOptions) {
  return createStore<BagState>()(
    persist(
      (set, get) => {
        const settle = (cart: StoreCart) => set({ cart, cartId: cart.id, count: countPieces(cart), status: 'ready', busy: false, error: null });
        const fail = (error: unknown) => {
          set({ busy: false, error: toCommerceError(error) });
          return false;
        };
        /** Runs one change against the current cart, creating the cart first when there is none. */
        async function change(run: (api: CommerceClient, cartId: string) => Promise<StoreCart>, create = false): Promise<boolean> {
          // One change at a time: two in flight would each settle their own cart
          // (the last reply wins), and two first adds would each create a cart.
          if (get().busy) return false;
          set({ busy: true, error: null });
          try {
            const api = await client();
            let cartId = get().cartId;
            if (!cartId) {
              if (!create) throw new CommerceError('not-found', 'The bag is empty.');
              cartId = (await api.cart.create()).id;
              set({ cartId });
            }
            settle(await run(api, cartId));
            return true;
          } catch (error) {
            return fail(error);
          }
        }

        return {
          cartId: null,
          count: 0,
          owner: null,
          cart: null,
          status: 'idle',
          error: null,
          busy: false,

          async load() {
            const { cartId } = get();
            if (!cartId) {
              set({ status: 'ready', cart: null, count: 0 });
              return;
            }
            set({ status: get().cart ? 'ready' : 'loading' });
            try {
              const cart = await (await client()).cart.retrieve(cartId);
              if (cart.completed_at) get().forget();
              else settle(cart);
            } catch (error) {
              const failure = toCommerceError(error);
              if (failure.kind === 'not-found') get().forget();
              else set({ status: get().cart ? 'ready' : 'error', error: failure });
            }
          },

          add: (variantId, quantity = 1) => change((api, cartId) => api.cart.addLine(cartId, variantId, Math.min(MAX_LINE_QUANTITY, Math.max(1, quantity))), true),
          setQuantity: (lineId, quantity) =>
            change((api, cartId) => api.cart.setQuantity(cartId, lineId, Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.trunc(quantity))))),
          remove: (lineId) => change((api, cartId) => api.cart.removeLine(cartId, lineId)),
          applyPromotion: (code) => {
            const trimmed = code.trim();
            if (!trimmed) return Promise.resolve(false);
            return change(async (api, cartId) => {
              const cart = await api.cart.applyPromotion(cartId, trimmed);
              // Medusa answers 200 and leaves an unknown code off the cart.
              if (!cart.promotions?.some((p) => p.code?.toLowerCase() === trimmed.toLowerCase())) {
                set({ cart, count: countPieces(cart) });
                throw new CommerceError('refused', `The code ${trimmed} is not valid.`);
              }
              return cart;
            });
          },
          removePromotion: (code) => change((api, cartId) => api.cart.removePromotion(cartId, code)),
          replace: settle,
          adopt: (cart, owner) =>
            set(cart ? { cart, cartId: cart.id, count: countPieces(cart), owner, status: 'ready', error: null } : { cart: null, cartId: null, count: 0, owner, status: 'ready', error: null }),
          forget: () => set({ cart: null, cartId: null, count: 0, owner: null, status: 'ready', error: null, busy: false }),
          clearError: () => set({ error: null }),
        };
      },
      {
        name,
        version: 1,
        storage: createJSONStorage(() => storage),
        partialize: ({ cartId, count, owner }) => ({ cartId, count, owner }),
        skipHydration: true,
      },
    ),
  );
}
