// The Medusa v2 adapter, on Medusa's official JS SDK (@medusajs/js-sdk
// 2.23.1, Store API). Medusa owns products, prices, carts, shipping options,
// tax and orders, and its Stripe payment provider owns the PaymentIntent and
// the payment webhook (docs/adr/0015-commerce-and-stripe-boundary.md).
//
// Calls used, all from the SDK's `store` namespace:
//   product.list / product.list({ handle })      catalog read, with region pricing
//   cart.create / createLineItem / updateLineItem / deleteLineItem / retrieve
//   cart.update (email, addresses) / addShippingMethod
//   fulfillment.listCartOptions                  shipping options for the cart
//   payment.initiatePaymentSession               Medusa creates the PaymentIntent
//   cart.complete                                Medusa authorizes and creates the order
//   order.retrieve                               signed-in order lookup
//   client.fetch('/store/carts/:id/checkout-status') checkout-only payment status
//   client.fetch('/store/returns')               return request (no SDK method in 2.23.1)
//   client.fetch('/store/carts/:id/delivery-slots') and '/delivery-slot'
//                                                white-glove slots and holds
//                                                (apps/medusa, M4)
//
// Medusa v2 answers amounts in the currency's main unit (34.95); every amount
// is converted to minor units here, the same way Medusa's Stripe provider
// converts the amount it charges.
import type { HttpTypes } from '@medusajs/types';
import { CommerceError } from './errors.ts';
import { fromMajorUnits, zero } from './money.ts';
import type {
  CartLineInput,
  CatalogPage,
  CatalogProduct,
  CatalogQuery,
  CheckoutInput,
  CheckoutSession,
  CommerceProvider,
  CommerceState,
  Address,
  DeliveryAvailability,
  DeliveryHold,
  Money,
  OrderState,
  OrderStatus,
  Quote,
  RefundRequestInput,
  RefundRequestResult,
  ShippingOption,
} from './types.ts';
import { assertCheckoutInput, assertId, assertRefundInput, assertSlotId, normalizeLines } from './validate.ts';

/** Medusa's provider id for the basic Stripe payment (`pp_{identifier}_{id}`). */
export const MEDUSA_STRIPE_PROVIDER_ID = 'pp_stripe_stripe';

export interface MedusaCommerceOptions {
  readonly backendUrl: string;
  readonly publishableKey: string;
  /** The region carts are priced in. Without it, Medusa uses the store's default region. */
  readonly regionId?: string | undefined;
  /**
   * The signed-in customer's Medusa bearer token, or `null` for a guest. In
   * this repo that is the token M2's exchange returns (POST
   * /store/identity/session, PR #67; ADR 0015 "Sessions and M2"), never the
   * Better Auth JWT itself.
   */
  readonly getAuthToken?: () => Promise<string | null> | string | null;
  /** Payment provider for checkout. Default {@link MEDUSA_STRIPE_PROVIDER_ID}. */
  readonly paymentProviderId?: string;
  /** For tests: a prebuilt SDK client. */
  readonly sdk?: MedusaStoreSdk;
}

/** The slice of the SDK this adapter calls, so tests can hand in a stub. */
export interface MedusaStoreSdk {
  readonly store: {
    readonly product: Pick<import('@medusajs/js-sdk').Store['product'], 'list'>;
    readonly cart: Pick<
      import('@medusajs/js-sdk').Store['cart'],
      'create' | 'retrieve' | 'update' | 'createLineItem' | 'updateLineItem' | 'deleteLineItem' | 'addShippingMethod' | 'complete'
    >;
    readonly fulfillment: Pick<import('@medusajs/js-sdk').Store['fulfillment'], 'listCartOptions'>;
    readonly payment: Pick<import('@medusajs/js-sdk').Store['payment'], 'initiatePaymentSession'>;
    readonly order: Pick<import('@medusajs/js-sdk').Store['order'], 'retrieve'>;
  };
  readonly client: { fetch: <T>(input: string, init?: { method?: string; body?: unknown; headers?: Record<string, string> }) => Promise<T> };
}

const PRODUCT_FIELDS = 'id,handle,title,description,thumbnail,*variants,*variants.calculated_price,+variants.inventory_quantity';
// `shipping_address.id` only says whether an address is set (quoteOf reads
// it for the tax line); the address itself is not fetched. Medusa returns only
// the relations a `fields` list names.
const CART_FIELDS =
  'id,currency_code,region_id,email,completed_at,subtotal,item_subtotal,discount_total,shipping_total,tax_total,total,*items,*shipping_methods,shipping_address.id';
const ORDER_FIELDS = 'id,display_id,status,payment_status,total,currency_code';
type ReceiptOrder = Pick<HttpTypes.StoreOrder, 'id' | 'display_id' | 'status' | 'payment_status' | 'total' | 'currency_code'>;

/** Reads `status` and `message` off whatever the SDK threw. */
function toCommerceError(error: unknown, what: string): CommerceError {
  if (error instanceof CommerceError) return error;
  const status = typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number' ? error.status : undefined;
  const message = error instanceof Error ? error.message : String(error);
  if (status === undefined) return new CommerceError('network', `${what}: Medusa did not answer (${message}).`, { cause: error });
  if (status === 404) return new CommerceError('not_found', `${what}: not found.`, { status, cause: error });
  if (status === 409) return new CommerceError('conflict', `${what}: ${message}`, { status, cause: error });
  if (status === 401 || status === 403) return new CommerceError('unauthorized', `${what}: Medusa refused the session.`, { status, cause: error });
  if (status === 400 && /inventory|stock/i.test(message)) return new CommerceError('out_of_stock', `${what}: ${message}`, { status, cause: error });
  if (status === 400) return new CommerceError('invalid_input', `${what}: ${message}`, { status, cause: error });
  return new CommerceError('backend', `${what}: Medusa answered ${status}.`, { status, cause: error });
}

const amount = (value: number | null | undefined, currency: string): Money => (value === null || value === undefined ? zero(currency) : fromMajorUnits(value, currency));

function toProduct(product: HttpTypes.StoreProduct): CatalogProduct {
  return {
    id: product.id,
    handle: product.handle,
    title: product.title,
    description: product.description ?? null,
    thumbnail: product.thumbnail ?? null,
    variants: (product.variants ?? []).map((variant) => {
      const price = variant.calculated_price;
      const inventory = variant.inventory_quantity;
      return {
        id: variant.id,
        title: variant.title ?? '',
        sku: variant.sku ?? null,
        price:
          price?.calculated_amount === null || price?.calculated_amount === undefined || price.currency_code === undefined || price.currency_code === null
            ? null
            : fromMajorUnits(price.calculated_amount, price.currency_code),
        inStock: variant.manage_inventory === false ? true : typeof inventory === 'number' ? inventory > 0 : null,
      };
    }),
  };
}

function toAddress(address: Address): HttpTypes.StoreAddAddress {
  return {
    first_name: address.firstName,
    last_name: address.lastName,
    address_1: address.address1,
    ...(address.address2 === undefined ? {} : { address_2: address.address2 }),
    city: address.city,
    province: address.province,
    postal_code: address.postalCode,
    country_code: address.countryCode.toLowerCase(),
    ...(address.phone === undefined ? {} : { phone: address.phone }),
  };
}

function orderState(paymentStatus: string | undefined, status: string | undefined): OrderState {
  if (status === 'canceled') return 'canceled';
  switch (paymentStatus) {
    // `partially_authorized` is not here: part of the total is still
    // unauthorized, so the order is not paid and the poll keeps waiting.
    case 'authorized':
    case 'captured':
    case 'partially_captured':
      return 'paid';
    case 'refunded':
      return 'refunded';
    case 'partially_refunded':
      return 'partially_refunded';
    case 'requires_action':
      return 'requires_action';
    case 'canceled':
      return 'canceled';
    default:
      return 'pending_payment';
  }
}

/** What apps/medusa's `GET /store/carts/:id/delivery-slots` answers. */
interface MedusaDeliverySlots {
  available: boolean;
  reason?: string;
  zone: { id: string; name: string; hold_minutes: number } | null;
  hold?: { id: string; slot_id: string; status: string; expires_at: string | null } | null;
  slots: { id: string; date: string; window: { id: string; label: string; start_hour: number; end_hour: number }; remaining: number }[];
}

const isoOrNull = (value: string | Date | null | undefined): string | null => (value === null || value === undefined ? null : new Date(value).toISOString());

export function createMedusaCommerce(options: MedusaCommerceOptions, sdkFactory: () => Promise<MedusaStoreSdk>): CommerceProvider {
  const providerId = options.paymentProviderId ?? MEDUSA_STRIPE_PROVIDER_ID;
  let sdkPromise: Promise<MedusaStoreSdk> | undefined = options.sdk === undefined ? undefined : Promise.resolve(options.sdk);
  // The SDK is imported on first use, so a screen that never calls Medusa
  // never loads it.
  const sdk = (): Promise<MedusaStoreSdk> => (sdkPromise ??= sdkFactory());

  const headers = async (): Promise<Record<string, string>> => {
    const token = await options.getAuthToken?.();
    return token === null || token === undefined || token === '' ? {} : { authorization: `Bearer ${token}` };
  };

  const call = async <T>(what: string, run: (client: MedusaStoreSdk, h: Record<string, string>) => Promise<T>): Promise<T> => {
    try {
      return await run(await sdk(), await headers());
    } catch (error) {
      throw toCommerceError(error, what);
    }
  };

  const readCheckoutReceipt = async (cartId: string, orderId: string): Promise<ReceiptOrder> => {
    const { order } = await call('Retrieve checkout receipt', (c, h) =>
      c.client.fetch<{ order: ReceiptOrder }>(`/store/carts/${encodeURIComponent(cartId)}/checkout-status`, { headers: h }),
    );
    if (order.id !== orderId) throw new CommerceError('not_found', 'Checkout receipt not found.', { status: 404 });
    return order;
  };

  const shippingOptionsFor = async (cartId: string): Promise<ShippingOption[]> => {
    const { shipping_options } = await call('List shipping options', (c, h) => c.store.fulfillment.listCartOptions({ cart_id: cartId }, h));
    return shipping_options.map((option) => ({
      id: option.id,
      name: option.name,
      amount:
        typeof option.amount === 'number' && option.calculated_price?.currency_code
          ? fromMajorUnits(option.amount, option.calculated_price.currency_code)
          : null,
    }));
  };

  const quoteOf = async (cart: HttpTypes.StoreCart, withOptions: boolean): Promise<Quote> => {
    const currency = cart.currency_code.toUpperCase();
    const lines = (cart.items ?? []).map((item) => ({
      id: item.id,
      variantId: item.variant_id ?? '',
      productTitle: item.product_title ?? item.title,
      variantTitle: item.variant_title ?? '',
      quantity: item.quantity,
      unitPrice: amount(item.unit_price, currency),
      subtotal: amount(item.subtotal, currency),
    }));
    const method = cart.shipping_methods?.[0];
    const hasAddress = cart.shipping_address !== undefined && cart.shipping_address !== null;
    return {
      cartId: cart.id,
      currency,
      lines,
      itemCount: lines.reduce((n, line) => n + line.quantity, 0),
      subtotal: amount(cart.item_subtotal ?? cart.subtotal, currency),
      discount: amount(cart.discount_total, currency),
      shipping: method === undefined ? null : amount(cart.shipping_total, currency),
      // Medusa's tax provider runs once there is an address; before that its
      // tax_total is 0, which would read as "no tax".
      tax: hasAddress || method !== undefined ? amount(cart.tax_total, currency) : null,
      total: amount(cart.total, currency),
      shippingOptions: withOptions && lines.length > 0 ? await shippingOptionsFor(cart.id) : [],
      selectedShippingOptionId: method?.shipping_option_id ?? null,
    };
  };

  const retrieve = (cartId: string) => call('Retrieve cart', (c, h) => c.store.cart.retrieve(cartId, { fields: CART_FIELDS }, h)).then((r) => r.cart);

  const state: CommerceState = { status: 'ready', mode: 'medusa' };

  return {
    mode: 'medusa',
    state: () => state,

    async listProducts(query: CatalogQuery = {}): Promise<CatalogPage> {
      const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
      const offset = Math.max(query.offset ?? 0, 0);
      const result = await call('List products', (c, h) =>
        c.store.product.list(
          {
            limit,
            offset,
            fields: PRODUCT_FIELDS,
            ...(options.regionId === undefined ? {} : { region_id: options.regionId }),
            ...(query.search === undefined || query.search.trim() === '' ? {} : { q: query.search.trim() }),
          },
          h,
        ),
      );
      return { products: result.products.map(toProduct), count: result.count, offset, limit };
    },

    async getProduct(handle: string): Promise<CatalogProduct | null> {
      assertId(handle, 'handle');
      const result = await call('Retrieve product', (c, h) =>
        c.store.product.list({ handle, limit: 1, fields: PRODUCT_FIELDS, ...(options.regionId === undefined ? {} : { region_id: options.regionId }) }, h),
      );
      const product = result.products[0];
      return product === undefined ? null : toProduct(product);
    },

    async createCart(lines: readonly CartLineInput[] = []): Promise<Quote> {
      const normalized = normalizeLines(lines);
      const { cart } = await call('Create cart', (c, h) =>
        c.store.cart.create(options.regionId === undefined ? {} : { region_id: options.regionId }, { fields: 'id' }, h),
      );
      for (const line of normalized) {
        await call('Add line', (c, h) => c.store.cart.createLineItem(cart.id, { variant_id: line.variantId, quantity: line.quantity }, { fields: 'id' }, h));
      }
      return quoteOf(await retrieve(cart.id), true);
    },

    async setLines(cartId: string, lines: readonly CartLineInput[]): Promise<Quote> {
      assertId(cartId, 'cartId');
      const wanted = new Map(normalizeLines(lines, { allowZero: true }).map((line) => [line.variantId, line.quantity]));
      const cart = await retrieve(cartId);
      if (cart.completed_at !== undefined && cart.completed_at !== null) throw new CommerceError('conflict', `Cart ${cartId} is already an order.`, { status: 409 });
      for (const item of cart.items ?? []) {
        const quantity = item.variant_id === undefined ? 0 : (wanted.get(item.variant_id) ?? 0);
        if (item.variant_id !== undefined) wanted.delete(item.variant_id);
        if (quantity === 0) await call('Remove line', (c, h) => c.store.cart.deleteLineItem(cartId, item.id, { fields: 'id' }, h));
        else if (quantity !== item.quantity) await call('Update line', (c, h) => c.store.cart.updateLineItem(cartId, item.id, { quantity }, { fields: 'id' }, h));
      }
      for (const [variantId, quantity] of wanted) {
        if (quantity > 0) await call('Add line', (c, h) => c.store.cart.createLineItem(cartId, { variant_id: variantId, quantity }, { fields: 'id' }, h));
      }
      return quoteOf(await retrieve(cartId), true);
    },

    async getQuote(cartId: string): Promise<Quote> {
      assertId(cartId, 'cartId');
      return quoteOf(await retrieve(cartId), true);
    },

    async startCheckout(input: CheckoutInput): Promise<CheckoutSession> {
      assertCheckoutInput(input);
      const { cartId } = input;
      await call('Set address', (c, h) =>
        c.store.cart.update(
          cartId,
          { email: input.email, shipping_address: toAddress(input.shippingAddress), billing_address: toAddress(input.billingAddress ?? input.shippingAddress) },
          { fields: 'id' },
          h,
        ),
      );
      await call('Set shipping', (c, h) => c.store.cart.addShippingMethod(cartId, { option_id: input.shippingOptionId }, { fields: 'id' }, h));
      const cart = await retrieve(cartId);
      if ((cart.items ?? []).length === 0) throw new CommerceError('not_ready', 'The cart is empty.');
      const { payment_collection } = await call('Open payment session', (c, h) =>
        // The SDK reads only the cart's id and payment collection from `cart`;
        // the amount is the payment collection's, which Medusa computes.
        c.store.payment.initiatePaymentSession(cart, { provider_id: providerId }, undefined, h),
      );
      const session = payment_collection.payment_sessions?.find((s) => s.provider_id === providerId);
      const data = session?.data as { id?: unknown; client_secret?: unknown } | undefined;
      if (session === undefined || typeof data?.id !== 'string' || typeof data.client_secret !== 'string') {
        throw new CommerceError('backend', `Medusa opened no ${providerId} session with a client secret. Check the Stripe provider in medusa-config.`);
      }
      const currency = (session.currency_code ?? cart.currency_code).toUpperCase();
      return {
        quote: await quoteOf(cart, false),
        payment: { provider: 'stripe', paymentIntentId: data.id, clientSecret: data.client_secret, amount: fromMajorUnits(session.amount, currency) },
      };
    },

    async completeCheckout(cartId: string): Promise<OrderStatus> {
      assertId(cartId, 'cartId');
      const result = await call('Complete cart', (c, h) => c.store.cart.complete(cartId, { fields: ORDER_FIELDS }, h));
      if (result.type === 'order') {
        const { order } = result;
        // Medusa's complete route omits the computed payment status. Keep
        // polling it with the original cart instead of opening the protected
        // order-detail route to guests. Never infer payment from order creation.
        const settledOrder = await readCheckoutReceipt(cartId, order.id).catch(() => order);
        return {
          orderId: settledOrder.id,
          displayId: settledOrder.display_id === undefined || settledOrder.display_id === null ? null : String(settledOrder.display_id),
          cartId,
          state: orderState(settledOrder.payment_status, settledOrder.status),
          total: amount(settledOrder.total, settledOrder.currency_code.toUpperCase()),
        };
      }
      // Medusa answers 200 with the cart for the two payment errors it
      // expects (store/carts/[id]/complete/route.ts): more action needed, or
      // authorization failed.
      const requiresMore = result.error.type === 'payment_requires_more_error';
      return {
        orderId: null,
        displayId: null,
        cartId,
        state: requiresMore ? 'requires_action' : 'payment_failed',
        total: amount(result.cart.total, result.cart.currency_code.toUpperCase()),
        message: result.error.message,
      };
    },

    async getOrderStatus(orderId: string, checkoutCartId?: string): Promise<OrderStatus> {
      assertId(orderId, 'orderId');
      if (checkoutCartId !== undefined) assertId(checkoutCartId, 'cartId');
      const order = checkoutCartId === undefined
        ? (await call('Retrieve order', (c, h) => c.store.order.retrieve(orderId, { fields: ORDER_FIELDS }, h))).order
        : await readCheckoutReceipt(checkoutCartId, orderId);
      return {
        orderId: order.id,
        displayId: order.display_id === undefined || order.display_id === null ? null : String(order.display_id),
        cartId: null,
        state: orderState(order.payment_status, order.status),
        total: amount(order.total, order.currency_code.toUpperCase()),
      };
    },

    async requestRefund(input: RefundRequestInput): Promise<RefundRequestResult> {
      assertRefundInput(input);
      // POST /store/returns (Medusa 2.8.0+). No `return_shipping.price` and no
      // `receive_now`: the route accepts both, and both are Medusa's to
      // decide, not the client's.
      const result = await call('Request return', (c, h) =>
        c.client.fetch<{ return: { id: string } }>('/store/returns', {
          method: 'POST',
          headers: h,
          body: {
            order_id: input.orderId,
            items: input.lines.map((line) => ({ id: line.lineId, quantity: line.quantity, ...(input.reasonId === undefined ? {} : { reason_id: input.reasonId }) })),
            return_shipping: { option_id: input.returnShippingOptionId },
            ...(input.note === undefined ? {} : { note: input.note }),
          },
        }),
      );
      return { requestId: result.return.id, state: 'requested' };
    },

    async getDeliverySlots(cartId: string): Promise<DeliveryAvailability> {
      assertId(cartId, 'cartId');
      const result = await call('List delivery slots', (c, h) =>
        c.client.fetch<MedusaDeliverySlots>(`/store/carts/${encodeURIComponent(cartId)}/delivery-slots`, { method: 'GET', headers: h }),
      );
      if (!result.available || result.zone === null) {
        return { available: false, reason: result.reason ?? 'White-glove delivery is not offered at this address.', slots: [], hold: null };
      }
      const hold = result.hold ?? null;
      return {
        available: true,
        zoneName: result.zone.name,
        holdMinutes: result.zone.hold_minutes,
        hold: hold === null ? null : { slotId: hold.slot_id, status: hold.status === 'confirmed' ? 'confirmed' : 'held', expiresAt: isoOrNull(hold.expires_at) },
        slots: result.slots.map((slot) => ({
          id: slot.id,
          date: slot.date,
          windowLabel: slot.window.label,
          startHour: slot.window.start_hour,
          endHour: slot.window.end_hour,
          remaining: slot.remaining,
        })),
      };
    },

    async holdDeliverySlot(cartId: string, slotId: string): Promise<DeliveryHold> {
      assertId(cartId, 'cartId');
      assertSlotId(slotId);
      const { hold } = await call('Hold delivery slot', (c, h) =>
        c.client.fetch<{ hold: { slot_id: string; expires_at: string | null } }>(`/store/carts/${encodeURIComponent(cartId)}/delivery-slot`, {
          method: 'POST',
          headers: h,
          body: { slot_id: slotId },
        }),
      );
      return { slotId: hold.slot_id, status: 'held', expiresAt: isoOrNull(hold.expires_at) };
    },
  };
}

/** Builds the real SDK client. Kept apart so the import happens on first use. */
export async function loadMedusaSdk(options: Pick<MedusaCommerceOptions, 'backendUrl' | 'publishableKey'>): Promise<MedusaStoreSdk> {
  const { default: Medusa } = await import('@medusajs/js-sdk');
  return new Medusa({
    baseUrl: options.backendUrl,
    publishableKey: options.publishableKey,
    // The session token is passed per call (getAuthToken); the SDK stores none.
    auth: { type: 'jwt', jwtTokenStorageMethod: 'nostore' },
  }) as unknown as MedusaStoreSdk;
}
