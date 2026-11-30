// Checkout, in the order the page asks for it: contact and address, delivery
// (and a white-glove slot), payment, then the order. Every step sends a choice
// to Medusa and keeps the cart Medusa answers with, so the totals on screen
// are always Medusa's (law 3).
import { createStore, type StoreApi } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { BagState } from './bag-store.ts';
import type { CommerceClient } from './client.ts';
import { CommerceError, toCommerceError } from './errors.ts';
import type { DeliverySlots, HeldSlot, StoreAddress, StoreOrder, StoreShippingOption } from './types.ts';

/** Medusa names payment providers pp_<identifier>_<id> (apps/medusa/src/payment-providers.ts). */
export const STRIPE_PROVIDER_ID = 'pp_stripe_stripe';
export const WHITE_GLOVE_CODE = 'white-glove';

export type CheckoutStep = 'address' | 'delivery' | 'payment' | 'done';

export interface PaymentSession {
  readonly providerId: string;
  /** Stripe's PaymentIntent client secret, for the Payment Element or PaymentSheet. Null for other providers. */
  readonly clientSecret: string | null;
}

export interface CheckoutState {
  readonly step: CheckoutStep;
  readonly options: readonly StoreShippingOption[];
  readonly slots: DeliverySlots | null;
  readonly hold: HeldSlot | null;
  readonly providers: readonly string[];
  readonly payment: PaymentSession | null;
  /** The placed order; its id is kept so the confirmation survives a reload. */
  readonly order: StoreOrder | null;
  readonly orderId: string | null;
  readonly busy: boolean;
  readonly error: CommerceError | null;

  submitAddress(email: string, address: StoreAddress): Promise<boolean>;
  chooseShipping(optionId: string): Promise<boolean>;
  holdSlot(slotId: string): Promise<boolean>;
  startPayment(providerId: string): Promise<boolean>;
  /** Completes the cart. Call after Stripe confirms the PaymentIntent, or at once for a provider with no card form. */
  place(): Promise<boolean>;
  loadOrder(): Promise<void>;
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

const EMPTY = { step: 'address', options: [], slots: null, hold: null, providers: [], payment: null, busy: false, error: null } as const;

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

          submitAddress: (email, address) =>
            step(async (api) => {
              const id = cartId();
              bag.getState().replace(await api.cart.setAddress(id, email.trim(), address));
              const options = await api.cart.shippingOptions(id);
              const slots = options.some(isWhiteGlove) ? await api.cart.deliverySlots(id) : null;
              return { options, slots, hold: null, payment: null, step: 'delivery' };
            }),

          chooseShipping: (optionId) =>
            step(async (api) => {
              const id = cartId();
              bag.getState().replace(await api.cart.chooseShipping(id, optionId));
              const chosen = get().options.find((o) => o.id === optionId);
              // A slot is refreshed on every choice: another bag may have taken the last place meanwhile.
              const slots = isWhiteGlove(chosen) ? await api.cart.deliverySlots(id) : get().slots;
              const providers = await api.cart.paymentProviders(bag.getState().cart?.region_id ?? (await api.region()).id);
              return { slots, providers, payment: null, step: isWhiteGlove(chosen) && !get().hold ? 'delivery' : 'payment' };
            }),

          holdSlot: (slotId) =>
            step(async (api) => {
              const id = cartId();
              const hold = await api.cart.holdSlot(id, slotId);
              return { hold, slots: await api.cart.deliverySlots(id), step: 'payment' };
            }),

          startPayment: (providerId) =>
            step(async (api) => {
              const id = cartId();
              const cart = await api.cart.retrieve(id);
              const collection = await api.cart.startPayment(cart, providerId);
              const session = collection.payment_sessions?.find((s) => s.provider_id === providerId);
              const secret = (session?.data as { client_secret?: unknown } | undefined)?.client_secret;
              bag.getState().replace(await api.cart.retrieve(id));
              return { payment: { providerId, clientSecret: typeof secret === 'string' ? secret : null } };
            }),

          place: () =>
            step(async (api) => {
              const result = await api.cart.complete(cartId());
              if (result.type === 'cart') {
                bag.getState().replace(result.cart);
                throw new CommerceError('refused', result.error.message);
              }
              bag.getState().forget();
              return { ...EMPTY, step: 'done', order: result.order, orderId: result.order.id };
            }),

          async loadOrder() {
            const { orderId, order } = get();
            if (!orderId || order?.id === orderId) return;
            await step(async (api) => ({ order: await api.orders.retrieve(orderId) }));
          },

          fail: (message) => set({ busy: false, error: new CommerceError('refused', message) }),
          edit: (target) => set({ step: target, payment: null, error: null }),
          reset: () => set({ ...EMPTY, order: null, orderId: null }),
        };
      },
      {
        name,
        version: 1,
        storage: createJSONStorage(() => storage),
        partialize: ({ orderId }) => ({ orderId }),
        skipHydration: true,
      },
    ),
  );
}
