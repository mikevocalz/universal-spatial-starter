// The register: one Zustand store that the Medusa admin page (web) and the
// staff app screen (native) both drive. It holds what the staff member chose
// (location, register, search, tenders) and what Medusa and Square answered
// (capabilities, catalog, cart, register session, checkout). It never
// computes a price, a tax, a discount or a payment result: totals come from
// the cart Medusa priced, and a sale is paid only when the checkout Medusa
// returns says so.
import { createStore, type StoreApi } from 'zustand/vanilla';
import { SquarePosRequestError, type SquarePosClient } from './client.ts';
import type {
  MoneyMinor,
  SquarePosCapabilitiesResponse,
  SquarePosCart,
  SquarePosCatalogVariant,
  SquarePosCheckout,
  SquarePosDeviceListResponse,
  SquarePosRegisterSession,
  SquarePosStaffResponse,
  SquarePosTender,
} from './contract.ts';
import { tenderOptions, type TenderOption, type TenderPlatform } from './tenders.ts';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/** The native Mobile Payments SDK, when this device has it. It takes the payment against Square's order and returns Square's payment id. */
export interface MobilePaymentsPort {
  takePayment(input: { squareOrderId: string; amount: MoneyMinor }): Promise<{ paymentId: string }>;
}

export type SaleStatus =
  /** Building the cart. */
  | 'idle'
  /** The checkout request is in flight. */
  | 'submitting'
  /** Square order created; a Terminal or the device SDK is taking the payment. */
  | 'awaiting_payment'
  /** Medusa says paid or completed. */
  | 'paid'
  /** Declined, failed or canceled; nothing stays charged. */
  | 'failed';

export interface RegisterState {
  readonly locationId: string | null;
  readonly registerId: string;
  readonly status: LoadStatus;
  readonly error: SquarePosRequestError | null;
  readonly me: SquarePosStaffResponse | null;
  readonly capabilities: SquarePosCapabilitiesResponse | null;
  readonly devices: SquarePosDeviceListResponse['devices'];
  /** The open register session, null when the register is closed. */
  readonly session: SquarePosRegisterSession | null;

  readonly query: string;
  readonly catalogStatus: LoadStatus;
  readonly catalogError: SquarePosRequestError | null;
  readonly variants: readonly SquarePosCatalogVariant[];
  /** Set when a scanned code matched nothing or several variants. */
  readonly scanMiss: string | null;

  readonly cart: SquarePosCart | null;
  readonly cartBusy: boolean;
  readonly cartError: SquarePosRequestError | null;

  readonly sale: SaleStatus;
  readonly saleError: SquarePosRequestError | null;
  readonly checkout: SquarePosCheckout | null;
  /** Idempotency key of the current attempt. Kept for a retry after a network or Square outage; replaced after a decline. */
  readonly attemptKey: string | null;

  selectLocation(locationId: string): Promise<void>;
  selectRegister(registerId: string): Promise<void>;
  search(query: string): Promise<void>;
  /** A code from a barcode scanner or typed by hand: adds the one variant whose barcode or SKU equals it. */
  scan(code: string): Promise<boolean>;
  add(variantId: string): Promise<void>;
  setQuantity(lineId: string, quantity: number): Promise<void>;
  applyPromotion(code: string): Promise<boolean>;
  removePromotion(code: string): Promise<void>;
  setCustomerEmail(email: string): Promise<boolean>;
  pay(tenders: SquarePosTender[], note?: string): Promise<void>;
  /** Asks Medusa again whether a Terminal or device payment finished. */
  verify(paymentId?: string): Promise<void>;
  cancelAwaiting(): Promise<void>;
  /** Clears the cart and the finished sale for the next customer. */
  newSale(): void;
  /** Leaves a failed or canceled sale and returns to the same cart. */
  backToCart(): void;
  /**
   * Takes over a cart another screen built for this location, such as box
   * office tickets held with the cart's id, and reads it back from Medusa.
   */
  resumeCart(cartId: string): Promise<boolean>;
  /** Forgets the location, its role, capabilities, register and cart. */
  leaveLocation(): void;
  openRegister(openingFloatMinor: number): Promise<boolean>;
  moveCash(type: 'paid_in' | 'paid_out', amountMinor: number, reason: string): Promise<boolean>;
  closeRegister(countedCashMinor: number, note?: string): Promise<boolean>;
  tenderOptions(platform: TenderPlatform): TenderOption[];
}

export interface RegisterStoreOptions {
  readonly client: SquarePosClient;
  /** A new random idempotency key, 8 to 64 characters of [A-Za-z0-9_-]. */
  readonly newKey: () => string;
  /** Present on a device with the native Mobile Payments SDK. */
  readonly mobilePayments?: MobilePaymentsPort | null;
  readonly registerId?: string;
}

function asRequestError(error: unknown): SquarePosRequestError {
  if (error instanceof SquarePosRequestError) return error;
  return new SquarePosRequestError('unknown', 0, error instanceof Error ? error.message : 'The request failed.');
}

/** Failures after which the same idempotency key is safe to send again: nothing was decided. */
const RETRY_SAME_KEY = new Set(['network', 'square_unavailable', 'unknown']);

export function saleStatusOf(checkout: SquarePosCheckout): SaleStatus {
  switch (checkout.status) {
    case 'awaiting_payment':
      return 'awaiting_payment';
    case 'paid':
    case 'completed':
    case 'partially_refunded':
    case 'refunded':
      return 'paid';
    case 'failed':
    case 'canceled':
      return 'failed';
  }
}

export function createRegisterStore(options: RegisterStoreOptions): StoreApi<RegisterState> {
  const { client } = options;
  // Answers for a location the staff member has since left are dropped.
  let generation = 0;

  return createStore<RegisterState>((set, get) => {
    async function cartCall(run: (cartId: string) => Promise<{ cart: SquarePosCart }>): Promise<boolean> {
      const { locationId, cart } = get();
      if (!locationId || get().cartBusy) return false;
      set({ cartBusy: true, cartError: null });
      try {
        const cartId = cart && !cart.completed_at ? cart.id : (await client.createCart({ square_location_id: locationId })).cart.id;
        const reply = await run(cartId);
        set({ cart: reply.cart, cartBusy: false });
        return true;
      } catch (error) {
        set({ cartBusy: false, cartError: asRequestError(error) });
        return false;
      }
    }

    async function loadSession(locationId: string, registerId: string, ticket: number) {
      try {
        const { session } = await client.currentSession(registerId, locationId);
        if (ticket === generation) set({ session });
      } catch (error) {
        const failure = asRequestError(error);
        if (ticket !== generation) return;
        // 404 register_closed is the normal answer for a closed register.
        if (failure.code === 'register_closed' || failure.code === 'unsupported') set({ session: null });
        else throw failure;
      }
    }

    function settle(checkout: SquarePosCheckout) {
      const sale = saleStatusOf(checkout);
      set({ checkout, sale, saleError: null, attemptKey: sale === 'failed' ? null : get().attemptKey });
    }

    return {
      locationId: null,
      registerId: options.registerId ?? 'register-1',
      status: 'idle',
      error: null,
      me: null,
      capabilities: null,
      devices: [],
      session: null,
      query: '',
      catalogStatus: 'idle',
      catalogError: null,
      variants: [],
      scanMiss: null,
      cart: null,
      cartBusy: false,
      cartError: null,
      sale: 'idle',
      saleError: null,
      checkout: null,
      attemptKey: null,

      async selectLocation(locationId) {
        const ticket = ++generation;
        set({
          locationId, status: 'loading', error: null, me: null, capabilities: null, devices: [], session: null,
          variants: [], catalogStatus: 'idle', cart: null, checkout: null, sale: 'idle', saleError: null, attemptKey: null,
        });
        try {
          const [me, capabilities] = await Promise.all([client.me(locationId), client.capabilities(locationId)]);
          if (ticket !== generation) return;
          set({ me, capabilities });
          const terminal = capabilities.capabilities.find((c) => c.name === 'payments_terminal')?.enabled ?? false;
          const registers = capabilities.capabilities.find((c) => c.name === 'register_sessions')?.enabled ?? false;
          await Promise.all([
            terminal ? client.devices(locationId).then((d) => { if (ticket === generation) set({ devices: d.devices }); }) : Promise.resolve(),
            registers ? loadSession(locationId, get().registerId, ticket) : Promise.resolve(),
          ]);
          if (ticket !== generation) return;
          set({ status: 'ready' });
          if (me.role) await get().search('');
        } catch (error) {
          if (ticket === generation) set({ status: 'error', error: asRequestError(error) });
        }
      },

      async selectRegister(registerId) {
        const { locationId } = get();
        set({ registerId, session: null });
        if (!locationId) return;
        try {
          await loadSession(locationId, registerId, generation);
        } catch (error) {
          set({ error: asRequestError(error) });
        }
      },

      async search(query) {
        const { locationId } = get();
        if (!locationId) return;
        const ticket = generation;
        set({ query, catalogStatus: 'loading', catalogError: null, scanMiss: null });
        try {
          const reply = await client.catalog({ square_location_id: locationId, ...(query.trim() ? { q: query.trim() } : {}), limit: 60 });
          if (ticket === generation && get().query === query) set({ variants: reply.variants, catalogStatus: 'ready' });
        } catch (error) {
          if (ticket === generation && get().query === query) set({ catalogStatus: 'error', catalogError: asRequestError(error) });
        }
      },

      async scan(code) {
        const { locationId } = get();
        const value = code.trim();
        if (!locationId || !value) return false;
        const ticket = generation;
        set({ scanMiss: null });
        try {
          const reply = await client.catalog({ square_location_id: locationId, code: value, limit: 5 });
          if (ticket !== generation) return false;
          const exact = reply.variants.filter((v) => v.barcode === value || v.sku === value);
          if (exact.length === 1 && exact[0]) {
            await get().add(exact[0].variant_id);
            return true;
          }
          set({ scanMiss: value, variants: reply.variants, query: value, catalogStatus: 'ready' });
          return false;
        } catch (error) {
          if (ticket === generation) set({ catalogError: asRequestError(error) });
          return false;
        }
      },

      async add(variantId) {
        const existing = get().cart?.lines.find((line) => line.variant_id === variantId);
        if (existing) {
          await get().setQuantity(existing.id, existing.quantity + 1);
          return;
        }
        await cartCall((cartId) => client.addLine(cartId, variantId, 1));
      },

      async setQuantity(lineId, quantity) {
        await cartCall((cartId) => client.setLineQuantity(cartId, lineId, Math.max(0, Math.min(999, Math.trunc(quantity)))));
      },

      applyPromotion: (code) => cartCall((cartId) => client.applyPromotion(cartId, code.trim())),

      async removePromotion(code) {
        await cartCall((cartId) => client.removePromotion(cartId, code));
      },

      setCustomerEmail: (email) => cartCall((cartId) => client.setCustomer(cartId, { email: email.trim() })),

      async pay(tenders, note) {
        const { locationId, cart, sale, registerId, session } = get();
        if (!locationId || !cart || cart.lines.length === 0 || sale === 'submitting' || sale === 'awaiting_payment') return;
        const attemptKey = get().attemptKey ?? options.newKey();
        set({ sale: 'submitting', saleError: null, attemptKey });
        try {
          const needsRegister = tenders.some((t) => t.type === 'cash');
          const { checkout } = await client.createCheckout({
            cart_id: cart.id,
            square_location_id: locationId,
            tenders,
            idempotency_key: attemptKey,
            ...(needsRegister && session ? { register_id: registerId } : {}),
            ...(note?.trim() ? { note: note.trim() } : {}),
          });
          settle(checkout);
          const mobile = options.mobilePayments;
          if (checkout.status === 'awaiting_payment' && tenders[0]?.type === 'mobile_payments_sdk' && mobile && checkout.square_order_id) {
            const { paymentId } = await mobile.takePayment({ squareOrderId: checkout.square_order_id, amount: checkout.total });
            await get().verify(paymentId);
          }
        } catch (error) {
          const failure = asRequestError(error);
          set({ sale: 'failed', saleError: failure, attemptKey: RETRY_SAME_KEY.has(failure.code) ? attemptKey : null });
        }
      },

      async verify(paymentId) {
        const { checkout } = get();
        if (!checkout) return;
        try {
          settle((await client.verify(checkout.id, paymentId ? { payment_id: paymentId } : {})).checkout);
        } catch (error) {
          set({ saleError: asRequestError(error) });
        }
      },

      async cancelAwaiting() {
        const { checkout } = get();
        if (!checkout || checkout.status !== 'awaiting_payment') return;
        try {
          settle((await client.cancel(checkout.id)).checkout);
        } catch (error) {
          set({ saleError: asRequestError(error) });
        }
      },

      newSale() {
        set({ cart: null, cartError: null, checkout: null, sale: 'idle', saleError: null, attemptKey: null, scanMiss: null });
      },

      backToCart() {
        if (get().sale === 'paid' || get().sale === 'submitting' || get().sale === 'awaiting_payment') return;
        set({ sale: 'idle', saleError: null, checkout: null });
      },

      async resumeCart(cartId) {
        const { locationId, sale } = get();
        if (!locationId || sale === 'submitting' || sale === 'awaiting_payment') return false;
        set({ cartBusy: true, cartError: null });
        try {
          const { cart } = await client.cart(cartId);
          if (cart.square_location_id !== locationId || cart.completed_at) {
            set({ cartBusy: false, cartError: new SquarePosRequestError('conflict', 409, 'That cart belongs to another location or is already paid.') });
            return false;
          }
          set({ cart, cartBusy: false, checkout: null, sale: 'idle', saleError: null, attemptKey: null });
          return true;
        } catch (error) {
          set({ cartBusy: false, cartError: asRequestError(error) });
          return false;
        }
      },

      leaveLocation() {
        generation += 1;
        set({
          locationId: null, status: 'idle', error: null, me: null, capabilities: null, devices: [], session: null, query: '',
          variants: [], catalogStatus: 'idle', catalogError: null, scanMiss: null, cart: null, cartError: null,
          checkout: null, sale: 'idle', saleError: null, attemptKey: null,
        });
      },

      async openRegister(openingFloatMinor) {
        const { locationId, registerId } = get();
        if (!locationId) return false;
        try {
          const { session } = await client.openRegister(registerId, {
            square_location_id: locationId,
            opening_float_minor: openingFloatMinor,
            idempotency_key: options.newKey(),
          });
          set({ session, error: null });
          return true;
        } catch (error) {
          set({ error: asRequestError(error) });
          return false;
        }
      },

      async moveCash(type, amountMinor, reason) {
        const { session } = get();
        if (!session) return false;
        try {
          const reply = await client.moveCash(session.id, { type, amount_minor: amountMinor, reason, idempotency_key: options.newKey() });
          set({ session: reply.session, error: null });
          return true;
        } catch (error) {
          set({ error: asRequestError(error) });
          return false;
        }
      },

      async closeRegister(countedCashMinor, note) {
        const { session } = get();
        if (!session) return false;
        try {
          const reply = await client.closeRegister(session.id, { counted_cash_minor: countedCashMinor, ...(note?.trim() ? { note: note.trim() } : {}) });
          // The closed session stays visible until the next open, so the variance can be read.
          set({ session: reply.session, error: null });
          return true;
        } catch (error) {
          set({ error: asRequestError(error) });
          return false;
        }
      },

      tenderOptions(platform) {
        const { capabilities, devices, session, me } = get();
        return tenderOptions({ capabilities, devices, session, permissions: me?.permissions ?? [], platform, mobileSdk: !!options.mobilePayments });
      },
    };
  });
}
