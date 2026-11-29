// The in-memory commerce backend: demo mode. Tests run the interface contract
// against it, and the app uses it when no Medusa backend is configured, so
// the storefront renders with no credentials. It prices on its side of the
// interface exactly as a real backend would, and it never moves money: its
// payment session is `provider: 'demo'`, and an order is paid only after
// `confirmDemoPayment`, which a screen must label as a simulation.
import { CommerceError } from './errors.ts';
import { money, zero } from './money.ts';
import type {
  CartLineInput,
  CatalogPage,
  CatalogProduct,
  CatalogQuery,
  CheckoutInput,
  CheckoutSession,
  CommerceProvider,
  CommerceState,
  DeliveryAvailability,
  DeliveryHold,
  Money,
  OrderState,
  OrderStatus,
  Quote,
  QuotedLine,
  RefundRequestInput,
  RefundRequestResult,
  ShippingOption,
} from './types.ts';
import { assertCheckoutInput, assertId, assertRefundInput, assertSlotId, normalizeLines } from './validate.ts';

/** A demo product: variant prices are minor units in the store currency. */
export interface DemoProduct {
  readonly id: string;
  readonly handle: string;
  readonly title: string;
  readonly description?: string;
  readonly thumbnail?: string;
  readonly variants: readonly { readonly id: string; readonly title: string; readonly sku?: string; readonly price: number; readonly stock?: number }[];
}

export interface MemoryCommerceOptions {
  /** ISO 4217 code for every price. Default `USD`. */
  readonly currency?: string;
  /** Default: {@link DEMO_CATALOG}. */
  readonly catalog?: readonly DemoProduct[];
  /** Default: one flat "Standard delivery" option. */
  readonly shippingOptions?: readonly { readonly id: string; readonly name: string; readonly price: number }[];
  /** Ids for carts, sessions and orders. Default: a counter, so tests are deterministic. */
  readonly newId?: (kind: 'cart' | 'line' | 'session' | 'order' | 'return') => string;
}

/**
 * Three pieces from the asset pack's catalog (packages/assets/seed/products.json),
 * under the handles, titles, SKUs and prices that apps/medusa's
 * `pnpm --filter medusa seed:catalog` gives them, so a page that joins on
 * `handle` finds the same product in demo mode and against Medusa. Medusa makes
 * its own ids; ids here are demo ids. Stock differs from the seed's 10 a variant
 * on purpose, so the demo shows an out-of-stock variant and an untracked one.
 * Replace them with `catalog`.
 */
export const DEMO_CATALOG: readonly DemoProduct[] = [
  {
    id: 'prod_demo_form_lounge_chair',
    handle: 'form-lounge-chair',
    title: 'Form Lounge Chair',
    description: 'Demo product served by the in-memory demo store.',
    variants: [
      { id: 'variant_demo_chair_cognac', title: 'Cognac leather', sku: 'form-lounge-chair-cognac-leather', price: 189_500, stock: 12 },
      { id: 'variant_demo_chair_espresso', title: 'Espresso leather', sku: 'form-lounge-chair-espresso-leather', price: 189_500, stock: 0 },
      { id: 'variant_demo_chair_boucle', title: 'Ivory boucle', sku: 'form-lounge-chair-ivory-boucle', price: 189_500, stock: 10 },
    ],
  },
  {
    id: 'prod_demo_quarry_side_table',
    handle: 'quarry-side-table',
    title: 'Quarry Side Table',
    description: 'Demo product served by the in-memory demo store.',
    variants: [
      { id: 'variant_demo_table', title: 'Travertine', sku: 'quarry-side-table-travertine', price: 69_500, stock: 30 },
      { id: 'variant_demo_table_walnut', title: 'Walnut', sku: 'quarry-side-table-walnut', price: 69_500, stock: 10 },
    ],
  },
  {
    id: 'prod_demo_halo_floor_lamp',
    handle: 'halo-floor-lamp',
    title: 'Halo Floor Lamp',
    description: 'Demo product served by the in-memory demo store.',
    variants: [{ id: 'variant_demo_lamp', title: 'Travertine', sku: 'halo-floor-lamp-travertine', price: 69_500 }],
  },
];

interface StoredCart {
  readonly id: string;
  lines: { id: string; variantId: string; quantity: number }[];
  shippingOptionId: string | null;
  email: string | null;
  completedOrderId: string | null;
  session: { id: string; amount: Money; outcome: 'pending' | 'succeeded' | 'failed' } | null;
}

interface StoredOrder {
  readonly id: string;
  readonly displayId: string;
  readonly cartId: string;
  readonly total: Money;
  readonly lines: ReadonlyMap<string, number>;
  state: OrderState;
}

/** The demo provider plus the one control a real backend never exposes to a client. */
export interface MemoryCommerce extends CommerceProvider {
  /**
   * Simulates the payment provider's answer for the cart's open session.
   * Only demo screens and tests call this; it is not on `CommerceProvider`.
   */
  confirmDemoPayment(cartId: string, outcome?: 'succeeded' | 'failed'): void;
}

export function createMemoryCommerce(options: MemoryCommerceOptions = {}): MemoryCommerce {
  const currency = (options.currency ?? 'USD').toUpperCase();
  const catalog = options.catalog ?? DEMO_CATALOG;
  const shippingOptions = options.shippingOptions ?? [{ id: 'so_demo_standard', name: 'Standard delivery (demo)', price: 2_500 }];
  let counter = 0;
  const newId = options.newId ?? ((kind) => `${kind}_demo_${(++counter).toString().padStart(4, '0')}`);
  const carts = new Map<string, StoredCart>();
  const orders = new Map<string, StoredOrder>();

  const variants = new Map(catalog.flatMap((product) => product.variants.map((variant) => [variant.id, { product, variant }] as const)));

  const toProduct = (product: DemoProduct): CatalogProduct => ({
    id: product.id,
    handle: product.handle,
    title: product.title,
    description: product.description ?? null,
    thumbnail: product.thumbnail ?? null,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      title: variant.title,
      sku: variant.sku ?? null,
      price: money(variant.price, currency),
      inStock: variant.stock === undefined ? null : variant.stock > 0,
    })),
  });

  const cartOf = (cartId: string): StoredCart => {
    assertId(cartId, 'cartId');
    const cart = carts.get(cartId);
    if (cart === undefined) throw new CommerceError('not_found', `No cart ${cartId}.`, { status: 404 });
    return cart;
  };

  const openCart = (cartId: string): StoredCart => {
    const cart = cartOf(cartId);
    if (cart.completedOrderId !== null) throw new CommerceError('conflict', `Cart ${cartId} is already an order.`, { status: 409 });
    return cart;
  };

  const quoteOf = (cart: StoredCart): Quote => {
    const lines: QuotedLine[] = cart.lines.map((line) => {
      const found = variants.get(line.variantId)!;
      return {
        id: line.id,
        variantId: line.variantId,
        productTitle: found.product.title,
        variantTitle: found.variant.title,
        quantity: line.quantity,
        unitPrice: money(found.variant.price, currency),
        subtotal: money(found.variant.price * line.quantity, currency),
      };
    });
    const subtotal = lines.reduce((sum, line) => sum + line.subtotal.amount, 0);
    const option = shippingOptions.find((o) => o.id === cart.shippingOptionId);
    const shipping = option === undefined ? null : money(option.price, currency);
    return {
      cartId: cart.id,
      currency,
      lines,
      itemCount: lines.reduce((n, line) => n + line.quantity, 0),
      subtotal: money(subtotal, currency),
      discount: zero(currency),
      shipping,
      // The demo store computes no tax and says so with `null`, rather than a made-up zero.
      tax: null,
      total: money(subtotal + (shipping?.amount ?? 0), currency),
      shippingOptions: shippingOptions.map((o): ShippingOption => ({ id: o.id, name: o.name, amount: money(o.price, currency) })),
      selectedShippingOptionId: cart.shippingOptionId,
    };
  };

  const applyLines = (cart: StoredCart, lines: readonly CartLineInput[]): void => {
    const next: StoredCart['lines'] = [];
    for (const line of normalizeLines(lines, { allowZero: true })) {
      if (line.quantity === 0) continue;
      const found = variants.get(line.variantId);
      if (found === undefined) throw new CommerceError('not_found', `No variant ${line.variantId}.`, { status: 404 });
      if (found.variant.stock !== undefined && found.variant.stock < line.quantity) {
        throw new CommerceError('out_of_stock', `${found.product.title} (${found.variant.title}) has ${found.variant.stock} left.`);
      }
      const existing = cart.lines.find((l) => l.variantId === line.variantId);
      next.push({ id: existing?.id ?? newId('line'), variantId: line.variantId, quantity: line.quantity });
    }
    cart.lines = next;
    // Lines changed, so any open payment session is for the wrong amount.
    cart.session = null;
  };

  const orderStatus = (order: StoredOrder): OrderStatus => ({
    orderId: order.id,
    displayId: order.displayId,
    cartId: order.cartId,
    state: order.state,
    total: order.total,
  });

  const state: CommerceState = {
    status: 'ready',
    mode: 'demo',
    reason: 'Demo mode: an in-memory store with demo stock and prices. No money moves.',
  };

  return {
    mode: 'demo',
    state: () => state,

    async listProducts(query: CatalogQuery = {}): Promise<CatalogPage> {
      const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
      const offset = Math.max(query.offset ?? 0, 0);
      const search = query.search?.trim().toLowerCase();
      const matched = catalog.filter((p) => search === undefined || search === '' || p.title.toLowerCase().includes(search));
      return { products: matched.slice(offset, offset + limit).map(toProduct), count: matched.length, offset, limit };
    },

    async getProduct(handle: string): Promise<CatalogProduct | null> {
      assertId(handle, 'handle');
      const product = catalog.find((p) => p.handle === handle);
      return product === undefined ? null : toProduct(product);
    },

    async createCart(lines: readonly CartLineInput[] = []): Promise<Quote> {
      const cart: StoredCart = { id: newId('cart'), lines: [], shippingOptionId: null, email: null, completedOrderId: null, session: null };
      applyLines(cart, lines);
      carts.set(cart.id, cart);
      return quoteOf(cart);
    },

    async setLines(cartId: string, lines: readonly CartLineInput[]): Promise<Quote> {
      const cart = openCart(cartId);
      applyLines(cart, lines);
      return quoteOf(cart);
    },

    async getQuote(cartId: string): Promise<Quote> {
      return quoteOf(cartOf(cartId));
    },

    async startCheckout(input: CheckoutInput): Promise<CheckoutSession> {
      assertCheckoutInput(input);
      const cart = openCart(input.cartId);
      if (cart.lines.length === 0) throw new CommerceError('not_ready', 'The cart is empty.');
      if (!shippingOptions.some((o) => o.id === input.shippingOptionId)) {
        throw new CommerceError('not_found', `No shipping option ${input.shippingOptionId}.`, { status: 404 });
      }
      cart.email = input.email;
      cart.shippingOptionId = input.shippingOptionId;
      const quote = quoteOf(cart);
      cart.session = { id: newId('session'), amount: quote.total, outcome: 'pending' };
      return { quote, payment: { provider: 'demo', sessionId: cart.session.id, amount: quote.total } };
    },

    async completeCheckout(cartId: string): Promise<OrderStatus> {
      const cart = cartOf(cartId);
      if (cart.completedOrderId !== null) return orderStatus(orders.get(cart.completedOrderId)!);
      if (cart.session === null) throw new CommerceError('not_ready', 'Start checkout before completing it.');
      if (cart.session.outcome === 'pending') {
        return { orderId: null, displayId: null, cartId, state: 'pending_payment', total: cart.session.amount };
      }
      if (cart.session.outcome === 'failed') {
        return { orderId: null, displayId: null, cartId, state: 'payment_failed', total: cart.session.amount, message: 'The demo payment was declined.' };
      }
      const id = newId('order');
      const order: StoredOrder = {
        id,
        displayId: String(orders.size + 1),
        cartId,
        total: cart.session.amount,
        lines: new Map(cart.lines.map((line) => [line.id, line.quantity])),
        state: 'paid',
      };
      orders.set(id, order);
      cart.completedOrderId = id;
      return orderStatus(order);
    },

    async getOrderStatus(orderId: string): Promise<OrderStatus> {
      assertId(orderId, 'orderId');
      const order = orders.get(orderId);
      if (order === undefined) throw new CommerceError('not_found', `No order ${orderId}.`, { status: 404 });
      return orderStatus(order);
    },

    async requestRefund(input: RefundRequestInput): Promise<RefundRequestResult> {
      assertRefundInput(input);
      const order = orders.get(input.orderId);
      if (order === undefined) throw new CommerceError('not_found', `No order ${input.orderId}.`, { status: 404 });
      if (order.state !== 'paid' && order.state !== 'partially_refunded') {
        throw new CommerceError('not_ready', `Order ${input.orderId} is ${order.state}; only a paid order can be returned.`);
      }
      if (!shippingOptions.some((o) => o.id === input.returnShippingOptionId)) {
        throw new CommerceError('not_found', `No return shipping option ${input.returnShippingOptionId}.`, { status: 404 });
      }
      for (const line of input.lines) {
        const bought = order.lines.get(line.lineId);
        if (bought === undefined) throw new CommerceError('not_found', `Order ${input.orderId} has no line ${line.lineId}.`, { status: 404 });
        if (line.quantity > bought) throw new CommerceError('invalid_input', `Line ${line.lineId} has ${bought} units; ${line.quantity} requested.`);
      }
      return { requestId: newId('return'), state: 'requested' };
    },

    // The demo store has no white-glove option, so it offers no slots.
    async getDeliverySlots(cartId: string): Promise<DeliveryAvailability> {
      assertId(cartId, 'cartId');
      cartOf(cartId);
      return { available: false, reason: 'The demo store offers no white-glove delivery.', slots: [], hold: null };
    },

    async holdDeliverySlot(cartId: string, slotId: string): Promise<DeliveryHold> {
      assertId(cartId, 'cartId');
      assertSlotId(slotId);
      cartOf(cartId);
      throw new CommerceError('not_ready', 'The demo store offers no white-glove delivery.');
    },

    confirmDemoPayment(cartId: string, outcome: 'succeeded' | 'failed' = 'succeeded'): void {
      const cart = cartOf(cartId);
      if (cart.session === null) throw new CommerceError('not_ready', 'No open demo payment session for this cart.');
      cart.session.outcome = outcome;
    },
  };
}
