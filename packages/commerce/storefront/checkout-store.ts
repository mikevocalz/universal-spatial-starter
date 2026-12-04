// Checkout, in the order the page asks for it: contact and address, delivery
// (and a white-glove slot), payment, then the order. Every step sends a choice
// to Medusa and keeps the cart Medusa answers with, so the totals on screen
// are always Medusa's (law 3).
import { createStore, type StoreApi } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { BagState } from './bag-store.ts';
import type { CheckoutReceipt, CommerceClient } from './client.ts';
import { CommerceError, toCommerceError } from './errors.ts';
import type { DeliverySlots, StoreAddress, StoreOrder, StoreShippingOption } from './types.ts';

/** Medusa names payment providers pp_<identifier>_<id> (apps/medusa/src/payment-providers.ts). */
export const STRIPE_PROVIDER_ID = 'pp_stripe_stripe';
export const WHITE_GLOVE_CODE = 'white-glove';
/** Shipping option type codes for collecting from a store (apps/medusa/src/modules/pickup/rules.ts). */
export const PICKUP_CODE = 'pickup';
export const CURBSIDE_CODE = 'curbside';

export type CheckoutStep = 'address' | 'delivery' | 'payment' | 'done';

export interface PaymentSession {
  readonly providerId: string;
  /** Stripe's PaymentIntent client secret, for the Payment Element or PaymentSheet. Null for other providers. */
  readonly clientSecret: string | null;
}

/** The white-glove window this bag holds. */
export interface Hold {
  readonly slot_id: string;
  readonly date: string;
  readonly window: string;
}

export interface CheckoutState {
  readonly step: CheckoutStep;
  readonly options: readonly StoreShippingOption[];
  readonly slots: DeliverySlots | null;
  readonly hold: Hold | null;
  readonly providers: readonly string[];
  readonly payment: PaymentSession | null;
  /**
   * Stripe confirmed the PaymentIntent but the order is not placed yet (the
   * place call failed). The card form must not show again: the next try only
   * places the order.
   */
  readonly paid: boolean;
  /** Provider-confirmed order or the reduced guest checkout receipt after reload. */
  readonly order: (CheckoutReceipt & Partial<StoreOrder>) | null;
  readonly orderId: string | null;
  readonly receiptCartId: string | null;
  readonly busy: boolean;
  readonly error: CommerceError | null;

  submitAddress(email: string, address: StoreAddress): Promise<boolean>;
  /** `data` is what the option asks for: `{ vehicle }` for curbside pickup. */
  chooseShipping(optionId: string, data?: Record<string, string>): Promise<boolean>;
  /** A gift card by its code, or with no code the signed-in customer's store credit. */
  applyCredit(code?: string): Promise<boolean>;
  removeCredit(accountId: string): Promise<boolean>;
  holdSlot(slotId: string): Promise<boolean>;
  startPayment(providerId: string): Promise<boolean>;
  /** Completes the cart. Call after Stripe confirms the PaymentIntent, or at once for a provider with no card form. */
  place(): Promise<boolean>;
  loadOrder(): Promise<void>;
  /** Stripe confirmed the payment; placing the order comes next. */
  markPaid(): void;
  /** A payment form's own failure (a declined card in Stripe's sheet), shown like a Medusa refusal. */
  fail(message: string): void;
  /** Back to an earlier step to change it. */
  edit(step: Exclude<CheckoutStep, 'done'>): void;
  reset(): void;
}

export interface CheckoutStoreOptions {
  readonly client: () => Promise<CommerceClient>;
  readonly bag: StoreApi<BagState>;
  readonly storage: StateStorage;
  readonly name?: string;
}

export const isWhiteGlove = (option: Pick<StoreShippingOption, 'type'> | null | undefined): boolean =>
  (option?.type as { code?: string } | undefined)?.code === WHITE_GLOVE_CODE;

export const isCurbside = (option: Pick<StoreShippingOption, 'type'> | null | undefined): boolean =>
  (option?.type as { code?: string } | undefined)?.code === CURBSIDE_CODE;
export const isPickup = (option: Pick<StoreShippingOption, 'type'> | null | undefined): boolean =>
  isCurbside(option) || (option?.type as { code?: string } | undefined)?.code === PICKUP_CODE;

/**
 * Whether anything in the bag is shipped. Medusa marks a line
 * requires_shipping false when its inventory item says so (downloads and
 * gift cards, apps/medusa/src/digital.ts), and completes such a bag with no
 * shipping method.
 */
export const needsShipping = (cart: { items?: readonly { requires_shipping?: boolean | null }[] | null } | null | undefined): boolean =>
  (cart?.items ?? []).some((i) => i.requires_shipping !== false);

const EMPTY = { step: 'address', options: [], slots: null, hold: null, providers: [], payment: null, paid: false, busy: false, error: null } as const;

/** The bag's live hold as the slots route reports it, with the window's label from the same answer. */
function holdFrom(slots: DeliverySlots | null): Hold | null {
  if (!slots?.available || !slots.hold) return null;
  const slot = slots.slots.find((s) => s.id === slots.hold!.slot_id);
  return slot ? { slot_id: slot.id, date: slot.date, window: slot.window.label } : null;
}

export function createCheckoutStore({ client, bag, storage, name = 'atelier-checkout' }: CheckoutStoreOptions) {
  return createStore<CheckoutState>()(
    persist(
      (set, get) => {
        function cartId(): string {
          const id = bag.getState().cartId;
          if (!id) throw new CommerceError('not-found', 'The bag is empty.');
          return id;
        }
        async function step(run: (api: CommerceClient) => Promise<Partial<CheckoutState>>): Promise<boolean> {
          // One call at a time, so a double tap cannot open two payment sessions or complete the cart twice.
          if (get().busy) return false;
          set({ busy: true, error: null });
          try {
            const next = await run(await client());
            set({ ...next, busy: false });
            return true;
          } catch (error) {
            set({ busy: false, error: toCommerceError(error) });
            return false;
          }
        }

        return {
          ...EMPTY,
          order: null,
          orderId: null,
          receiptCartId: null,

          submitAddress: (email, address) =>
            step(async (api) => {
              const id = cartId();
              const addressed = await api.cart.setAddress(id, email.trim(), address);
              bag.getState().replace(addressed);
              // Nothing to deliver: straight to payment, with no shipping method.
              if (!needsShipping(addressed)) {
                const providers = await api.cart.paymentProviders(addressed.region_id ?? (await api.region()).id);
                return { options: [], slots: null, hold: null, providers, payment: null, paid: false, step: 'payment' };
              }
              const options = await api.cart.shippingOptions(id);
              const slots = options.some(isWhiteGlove) ? await api.cart.deliverySlots(id) : null;
              return { options, slots, hold: null, payment: null, step: 'delivery' };
            }),

          chooseShipping: (optionId, data) =>
            step(async (api) => {
              const id = cartId();
              bag.getState().replace(await api.cart.chooseShipping(id, optionId, data));
              const chosen = get().options.find((o) => o.id === optionId);
              // A slot is refreshed on every choice: another bag may have taken the last place meanwhile.
              const whiteGlove = isWhiteGlove(chosen);
              const slots = whiteGlove ? await api.cart.deliverySlots(id) : get().slots;
              // Only a hold Medusa still reports counts; parcel delivery needs none.
              const hold = whiteGlove ? holdFrom(slots) : null;
              const providers = await api.cart.paymentProviders(bag.getState().cart?.region_id ?? (await api.region()).id);
              return { slots, hold, providers, payment: null, paid: false, step: whiteGlove && !hold ? 'delivery' : 'payment' };
            }),

          holdSlot: (slotId) =>
            step(async (api) => {
              const id = cartId();
              const held = await api.cart.holdSlot(id, slotId);
              const slots = await api.cart.deliverySlots(id);
              return { hold: holdFrom(slots) ?? { slot_id: held.slot_id, date: held.date, window: held.window }, slots, payment: null, step: 'payment' };
            }),

          // A new total needs a new payment session: the open one was for the old amount.
          applyCredit: (code) =>
            step(async (api) => {
              bag.getState().replace(await api.cart.applyCredit(cartId(), code?.trim() || undefined));
              return { payment: null, paid: false };
            }),

          removeCredit: (accountId) =>
            step(async (api) => {
              bag.getState().replace(await api.cart.removeCredit(cartId(), accountId));
              return { payment: null, paid: false };
            }),

          startPayment: (providerId) =>
            step(async (api) => {
              const id = cartId();
              const cart = await api.cart.retrieve(id);
              const collection = await api.cart.startPayment(cart, providerId);
              const session = collection.payment_sessions?.find((s) => s.provider_id === providerId);
              const secret = (session?.data as { client_secret?: unknown } | undefined)?.client_secret;
              if (providerId === STRIPE_PROVIDER_ID && typeof secret !== 'string') throw new CommerceError('unavailable', 'Stripe did not open a payment.');
              bag.getState().replace(await api.cart.retrieve(id));
              return { payment: { providerId, clientSecret: typeof secret === 'string' ? secret : null }, paid: false };
            }),

          place: () =>
            step(async (api) => {
              const id = cartId();
              const result = await api.cart.complete(id);
              if (result.type === 'cart') {
                bag.getState().replace(result.cart);
                throw new CommerceError('refused', result.error.message);
              }
              bag.getState().forget();
              return { ...EMPTY, step: 'done', order: result.order, orderId: result.order.id, receiptCartId: id };
            }),

          async loadOrder() {
            const { orderId, order, receiptCartId } = get();
            if (!orderId || order?.id === orderId) return;
            await step(async (api) => {
              try {
                return { order: await api.orders.retrieve(orderId) };
              } catch (error) {
                const refusal = toCommerceError(error);
                if (!receiptCartId || ![401, 403, 404].includes(refusal.status ?? 0)) throw refusal;
                const receipt = await api.cart.checkoutReceipt(receiptCartId);
                if (receipt.id !== orderId) throw new CommerceError('not-found', 'Checkout receipt does not match this order.');
                return { step: 'done', order: receipt };
              }
            });
          },

          markPaid: () => set({ paid: true }),
          fail: (message) => set({ busy: false, error: new CommerceError('refused', message) }),
          edit: (target) => set({ step: target, payment: null, paid: false, error: null }),
          reset: () => set({ ...EMPTY, order: null, orderId: null, receiptCartId: null }),
        };
      },
      {
        name,
        version: 1,
        storage: createJSONStorage(() => storage),
        // Never persist the response, contact information, items or payment data.
        partialize: ({ orderId, receiptCartId }) => ({ orderId, receiptCartId }),
        skipHydration: true,
      },
    ),
  );
}
