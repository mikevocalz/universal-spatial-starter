// The bag is a Medusa cart (docs/AUTH-CONTRACT.md, "Guest cart merge"). The
// device keeps the cart id and the piece count, so the global action shows a
// count at first paint and a reload or relaunch finds the same bag; the cart
// itself is always read back from Medusa. The id is a guest's only credential
// for their cart, so native storage is the keychain or keystore.
import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { CommerceClient } from './client.ts';
import { CommerceError, toCommerceError } from './errors.ts';
import { resolveRoom, RoomReadError, type RoomLineProblem, type RoomSource } from './room-bag.ts';
import type { StoreCart } from './types.ts';
import type { MenuChoice, RestaurantContext } from './restaurant.ts';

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
  addMenuItem(context: RestaurantContext, item: MenuChoice): Promise<boolean>;
  /**
   * "Add this room to bag": every piece placed in a saved room, as cart lines
   * in one action. Needs `rooms` in the store options.
   */
  addRoomToBag(roomId: string): Promise<RoomBagResult>;
  /**
   * The same, for a room the customer has not saved: a document shaped like
   * a saved room (placements with populated products). The room editor uses
   * it when a save is refused for a Studio+ feature, so shopping never waits
   * on a membership (W9).
   */
  addRoomDocToBag(room: unknown): Promise<RoomBagResult>;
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

/** What "Add this room to bag" did. */
export type RoomBagResult =
  | { readonly ok: true; readonly added: number; readonly skipped: readonly RoomLineProblem[] }
  | { readonly ok: false; readonly reason: string; readonly skipped: readonly RoomLineProblem[] };

export interface BagStoreOptions {
  readonly client: () => Promise<CommerceClient>;
  /** Where saved rooms are read from, for `addRoomToBag`. */
  readonly rooms?: () => Promise<RoomSource>;
  readonly storage: StateStorage;
  /** Storage key. */
  readonly name?: string;
}

export function createBagStore({ client, rooms, storage, name = 'atelier-bag' }: BagStoreOptions) {
  return createStore<BagState>()(
    persist(
      (set, get) => {
        const settle = (cart: StoreCart) => set({ cart, cartId: cart.id, count: countPieces(cart), status: 'ready', busy: false, error: null });
        const fail = (error: unknown) => {
          set({ busy: false, error: toCommerceError(error) });
          return false;
        };
        /** Sends a resolved room's lines to Medusa in one request. */
        async function addResolved({ lines, skipped }: ReturnType<typeof resolveRoom>): Promise<RoomBagResult> {
          if (lines.length === 0) return { ok: false, reason: 'Nothing in this room can be bought yet.', skipped };
          const before = get().count;
          const ok = await change((api, cartId) => api.cart.addLines(cartId, lines), true);
          if (!ok) return { ok: false, reason: get().error?.message ?? 'The bag did not take the room.', skipped };
          return { ok: true, added: get().count - before, skipped };
        }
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
          addMenuItem: (context, item) => change(async (api, cartId) => {
            const { addToRestaurantCart } = await import('./restaurant.ts');
            return addToRestaurantCart(api.cart, cartId, context, item);
          }, true),
          async addRoomToBag(roomId) {
            if (get().busy) return { ok: false, reason: 'The bag is still saving your last change.', skipped: [] };
            if (!rooms) return { ok: false, reason: 'Rooms are not available here.', skipped: [] };
            let room: unknown;
            try {
              room = await (await rooms()).read(roomId);
            } catch (error) {
              return { ok: false, reason: error instanceof RoomReadError ? error.message : 'The room could not be loaded.', skipped: [] };
            }
            return addResolved(resolveRoom(room));
          },
          addRoomDocToBag(room) {
            if (get().busy) return Promise.resolve({ ok: false, reason: 'The bag is still saving your last change.', skipped: [] });
            return addResolved(resolveRoom(room));
          },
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
