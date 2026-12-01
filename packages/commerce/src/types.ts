// The provider-neutral storefront and checkout contract
// (docs/adr/0015-commerce-and-stripe-boundary.md). The storefront and the
// checkout screens talk to this interface only; the Medusa adapter and the
// in-memory demo adapter implement it.
//
// Law 9 holds at the type level: nothing a client sends carries a price.
// `CartLineInput` is a variant id and a quantity; every amount in a `Quote`,
// `CheckoutSession` or `OrderStatus` came back from the commerce backend.

/** An integer amount in the currency's minor unit (cents for USD) with its ISO 4217 code, upper case. */
export interface Money {
  readonly amount: number;
  readonly currency: string;
}

/** What the commerce layer can do right now. The UI reads this to say why checkout is off. */
export type CommerceStatus = 'unconfigured' | 'ready' | 'error';

/** Which backend answers: Medusa, or the in-memory demo store. */
export type CommerceMode = 'medusa' | 'demo';

export interface CommerceState {
  readonly status: CommerceStatus;
  readonly mode: CommerceMode;
  /** Why the status is not `ready`, in words a developer can act on. Never holds a secret. */
  readonly reason?: string;
}

export interface CatalogVariant {
  readonly id: string;
  readonly title: string;
  readonly sku: string | null;
  /** The backend's price for this variant in the current region, or `null` when it has none there. */
  readonly price: Money | null;
  /** `null` when the backend does not report stock for this variant. */
  readonly inStock: boolean | null;
}

export interface CatalogProduct {
  readonly id: string;
  readonly handle: string;
  readonly title: string;
  readonly description: string | null;
  readonly thumbnail: string | null;
  readonly variants: readonly CatalogVariant[];
}

export interface CatalogQuery {
  readonly limit?: number;
  readonly offset?: number;
  /** Free-text search, passed to the backend as is. */
  readonly search?: string;
}

export interface CatalogPage {
  readonly products: readonly CatalogProduct[];
  readonly count: number;
  readonly offset: number;
  readonly limit: number;
}

/** One line as the client sends it: which variant and how many. Never a price. */
export interface CartLineInput {
  readonly variantId: string;
  readonly quantity: number;
}

/** One line as the backend priced it. */
export interface QuotedLine {
  readonly id: string;
  readonly variantId: string;
  readonly productTitle: string;
  readonly variantTitle: string;
  readonly quantity: number;
  readonly unitPrice: Money;
  readonly subtotal: Money;
}

export interface ShippingOption {
  readonly id: string;
  readonly name: string;
  /** `null` when the backend prices the option only once an address is set. */
  readonly amount: Money | null;
}

/**
 * The bag priced by the backend. `tax` and `shipping` stay `null` until the
 * backend has what it needs to compute them (an address, a chosen option),
 * so the UI can say "calculated at checkout" instead of showing a guess.
 */
export interface Quote {
  readonly cartId: string;
  readonly currency: string;
  readonly lines: readonly QuotedLine[];
  /** Pieces, not lines. */
  readonly itemCount: number;
  readonly subtotal: Money;
  readonly discount: Money;
  readonly shipping: Money | null;
  readonly tax: Money | null;
  readonly total: Money;
  readonly shippingOptions: readonly ShippingOption[];
  readonly selectedShippingOptionId: string | null;
}

export interface Address {
  readonly firstName: string;
  readonly lastName: string;
  readonly address1: string;
  readonly address2?: string;
  readonly city: string;
  /** State or province code, e.g. `NY`. */
  readonly province: string;
  readonly postalCode: string;
  /** ISO 3166-1 alpha-2, lower or upper case. */
  readonly countryCode: string;
  readonly phone?: string;
}

export interface CheckoutInput {
  readonly cartId: string;
  readonly email: string;
  readonly shippingAddress: Address;
  /** Defaults to the shipping address. */
  readonly billingAddress?: Address;
  readonly shippingOptionId: string;
}

/**
 * What the client needs to collect payment. For Stripe this is the client
 * secret of a PaymentIntent the commerce backend created; the client hands
 * it to the Payment Element or PaymentSheet and never decides on its own that
 * the order is paid.
 */
export type PaymentSession =
  | {
      readonly provider: 'stripe';
      readonly paymentIntentId: string;
      readonly clientSecret: string;
      readonly amount: Money;
    }
  | {
      /** The in-memory store: no money moves. The UI must say so. */
      readonly provider: 'demo';
      readonly sessionId: string;
      readonly amount: Money;
    };

export interface CheckoutSession {
  readonly quote: Quote;
  readonly payment: PaymentSession;
}

/**
 * Where an order stands, as the backend reports it. The confirmation screen
 * polls this; only `paid` means the backend saw the payment authorized or
 * captured.
 */
export type OrderState = 'pending_payment' | 'requires_action' | 'paid' | 'payment_failed' | 'canceled' | 'refunded' | 'partially_refunded';

export interface OrderStatus {
  /** `null` while the cart has not become an order yet. */
  readonly orderId: string | null;
  readonly displayId: string | null;
  readonly cartId: string | null;
  readonly state: OrderState;
  readonly total: Money | null;
  /** Why payment did not go through, as the backend said it. */
  readonly message?: string;
}

export interface RefundRequestInput {
  readonly orderId: string;
  readonly lines: readonly { readonly lineId: string; readonly quantity: number }[];
  /** The backend's return shipping option. Its price is the backend's to set. */
  readonly returnShippingOptionId: string;
  readonly reasonId?: string;
  readonly note?: string;
}

/**
 * A refund is requested, never granted, from the storefront: the backend
 * opens a return, and staff issue the refund after it arrives.
 */
export interface RefundRequestResult {
  readonly requestId: string;
  readonly state: 'requested';
}

/**
 * One white-glove delivery slot: a window on a date, in the delivery zone's
 * own time zone. Slots are the backend's; the client only picks one.
 */
export interface DeliverySlot {
  /** The backend's slot id, `{windowId}@{YYYY-MM-DD}`. */
  readonly id: string;
  /** `YYYY-MM-DD`. */
  readonly date: string;
  readonly windowLabel: string;
  /** Hours of the day, 0 to 24, in the zone's time zone. */
  readonly startHour: number;
  readonly endHour: number;
  /** Places left. 0 means full. */
  readonly remaining: number;
}

/** A slot held for the cart until `expiresAt`, or confirmed by an order (`expiresAt` is then `null`). */
export interface DeliveryHold {
  readonly slotId: string;
  readonly status: 'held' | 'confirmed';
  /** ISO 8601. */
  readonly expiresAt: string | null;
}

/**
 * White-glove delivery for the cart's shipping address. A white-glove order
 * completes only with a live hold, so checkout reads this after
 * `startCheckout` (which sets the address and the shipping method) and calls
 * `holdDeliverySlot` before payment is confirmed.
 */
export type DeliveryAvailability =
  | { readonly available: false; readonly reason: string; readonly slots: readonly []; readonly hold: null }
  | {
      readonly available: true;
      readonly zoneName: string;
      /** How long a hold lasts. */
      readonly holdMinutes: number;
      readonly hold: DeliveryHold | null;
      readonly slots: readonly DeliverySlot[];
    };

/** The interface every commerce backend implements. Every method may throw a `CommerceError`. */
export interface CommerceProvider {
  readonly mode: CommerceMode;
  state(): CommerceState;
  listProducts(query?: CatalogQuery): Promise<CatalogPage>;
  /** `null` when no product has that handle. */
  getProduct(handle: string): Promise<CatalogProduct | null>;
  /** Creates a cart, optionally with lines, and returns it priced. */
  createCart(lines?: readonly CartLineInput[]): Promise<Quote>;
  /** Makes the cart hold exactly `lines` (quantity 0 or a missing line removes it). */
  setLines(cartId: string, lines: readonly CartLineInput[]): Promise<Quote>;
  getQuote(cartId: string): Promise<Quote>;
  /** Sets contact, address and shipping, and opens a payment session for the backend's total. */
  startCheckout(input: CheckoutInput): Promise<CheckoutSession>;
  /**
   * Asks the backend to turn the cart into an order once the client has
   * confirmed payment with the payment provider. The backend checks the
   * payment itself. Safe to call twice: a completed cart answers its order.
   */
  completeCheckout(cartId: string): Promise<OrderStatus>;
  /** The original cart ID is required for guest checkout polling. An order ID alone does not authorize a guest read. */
  getOrderStatus(orderId: string, checkoutCartId?: string): Promise<OrderStatus>;
  requestRefund(input: RefundRequestInput): Promise<RefundRequestResult>;
  /** White-glove slots for the cart's shipping address. Parcel orders need none. */
  getDeliverySlots(cartId: string): Promise<DeliveryAvailability>;
  /**
   * Holds one slot for the cart. The white-glove option must already be the
   * cart's shipping method. Holding another slot releases the first; holding
   * the same one again returns the live hold without extending it.
   */
  holdDeliverySlot(cartId: string, slotId: string): Promise<DeliveryHold>;
}
