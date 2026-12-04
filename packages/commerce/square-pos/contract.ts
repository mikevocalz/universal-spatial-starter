// Request and response types for the Square point-of-sale routes that
// apps/medusa serves under /admin/square-pos. The POS screens and the box
// office import these instead of redeclaring them; the Medusa routes are
// typed against the same file, so a change here breaks both sides at build
// time. Types only: importing this file pulls in no runtime code.
//
// Rules the routes keep, which callers can rely on:
// - Medusa owns the cart, prices, tax, discounts, stock and the order. A
//   caller never sends an amount except the cash the customer handed over.
// - Amounts are integer minor units (cents for USD) with an ISO 4217 code.
// - The server creates the Square order and payment with the merchant's
//   OAuth token. Card data never reaches Medusa: a card tender carries the
//   one-time source id from Square's Web Payments SDK.
// - A checkout is paid only after the server read the payment back from
//   Square (status COMPLETED, same amount, currency, order and location).
//   The Medusa order is then created once; a repeated call returns it.
// - Every write takes an idempotency key chosen by the caller, one per
//   logical attempt. Retrying with the same key returns the same checkout or
//   refund; it never charges or refunds twice.
// - Every route answers for the organization of the signed-in staff member
//   only. A location or checkout of another merchant answers 404.

/** Base path of the routes, relative to the Medusa backend URL. */
export const SQUARE_POS_BASE_PATH = '/admin/square-pos' as const;

/** ISO 4217 currency code, upper case (for example `USD`). */
export type CurrencyCode = string;

export interface MoneyMinor {
  /** Integer amount in the currency's minor unit. */
  amount: number;
  currency: CurrencyCode;
}

/** Error body of every 4xx and 5xx answer. Show the user a message chosen by `code`. */
export interface SquarePosError {
  code: SquarePosErrorCode;
  message: string;
}

export type SquarePosErrorCode =
  | 'invalid_input'
  | 'not_found'
  /** The Square connection is missing, disconnected or lacks a permission this call needs. */
  | 'not_connected'
  | 'missing_permission'
  /** Square's API did not answer, or answered 5xx. Safe to retry with the same idempotency key. */
  | 'square_unavailable'
  /** Square declined or rejected the payment. The checkout is `failed`; start a new attempt with a new key. */
  | 'payment_declined'
  /** The cart is already completed or another checkout for it is in progress. */
  | 'conflict'
  /** Medusa's totals and Square's order total differ; nothing was charged. */
  | 'amount_mismatch'
  | 'out_of_stock'
  /** The capability is not enabled for this merchant, location or platform. */
  | 'unsupported';

// ------------------------------------------------------------------ capabilities

/** A Square capability the POS may offer only when `enabled` is true. */
export type SquareCapabilityName =
  | 'catalog_read'
  | 'catalog_sync'
  | 'inventory_read'
  | 'inventory_sync'
  | 'orders'
  | 'payments_card'
  | 'payments_cash'
  | 'payments_terminal'
  | 'payments_mobile_sdk'
  | 'refunds'
  | 'customers'
  | 'gift_cards'
  | 'webhooks';

export interface SquareCapability {
  name: SquareCapabilityName;
  enabled: boolean;
  /** OAuth permissions the capability needs, as Square names them. */
  required_scopes: string[];
  /** Required permissions the merchant has not granted. Empty when `enabled`. */
  missing_scopes: string[];
  /** Why it is off, when it is: `missing_scopes`, `not_connected`, `no_device`, `sandbox_only`, `not_configured`. */
  reason: string | null;
}

/** GET /admin/square-pos/capabilities?square_location_id=… */
export interface SquarePosCapabilitiesResponse {
  merchant_id: string;
  square_location_id: string;
  environment: 'sandbox';
  capabilities: SquareCapability[];
}

// ------------------------------------------------------------------ catalog

/** GET /admin/square-pos/catalog query string. */
export interface SquarePosCatalogQuery {
  square_location_id: string;
  /** Matches title, SKU or barcode. */
  q?: string;
  category_id?: string;
  /** 1 to 200, default 50. */
  limit?: number;
  offset?: number;
}

export interface SquarePosCatalogVariant {
  variant_id: string;
  product_id: string;
  product_title: string;
  variant_title: string | null;
  sku: string | null;
  barcode: string | null;
  thumbnail: string | null;
  category_ids: string[];
  /** Medusa's price for the location's region, tax excluded. Null when the variant has no price there. */
  price: MoneyMinor | null;
  /** Stock at the Medusa stock location mapped to this Square location. Null when not tracked. */
  available_quantity: number | null;
  /** The Square item variation this variant is mapped to, if any. */
  square_variation_id: string | null;
}

export interface SquarePosCatalogResponse {
  square_location_id: string;
  stock_location_id: string;
  region_id: string;
  currency: CurrencyCode;
  variants: SquarePosCatalogVariant[];
  count: number;
  limit: number;
  offset: number;
}

// ------------------------------------------------------------------ checkouts

/**
 * How the customer pays.
 * - `card`: a one-time `source_id` from Square's Web Payments SDK (card, Apple
 *   Pay, Google Pay), plus its buyer verification token when the SDK gave one.
 * - `terminal`: the server sends a Terminal checkout to a paired Square
 *   Terminal; the checkout answers `awaiting_payment` until `verify` sees it paid.
 * - `mobile_payments_sdk`: the native Mobile Payments SDK takes the payment on
 *   the device against `square_order_id`; then call `verify` with its payment id.
 * - `cash`: the cash the customer handed over; Square records it and the
 *   change due comes back in the checkout.
 */
export type SquarePosTender =
  | { type: 'card'; source_id: string; verification_token?: string }
  | { type: 'terminal'; device_id: string }
  | { type: 'mobile_payments_sdk' }
  | { type: 'cash'; amount_tendered_minor: number };

export type SquarePosTenderType = SquarePosTender['type'];

/** POST /admin/square-pos/checkouts */
export interface SquarePosCheckoutCreateRequest {
  /** A Medusa cart whose region matches the location's region. Medusa prices it. */
  cart_id: string;
  square_location_id: string;
  tender: SquarePosTender;
  /** One per logical attempt, 8 to 64 characters of [A-Za-z0-9_-]. */
  idempotency_key: string;
  /** Optional Square customer to attach to the Square order. */
  square_customer_id?: string;
  /** Printed on the Square receipt; at most 500 characters. */
  note?: string;
}

/**
 * - `awaiting_payment`: Square order created, waiting for a Terminal or
 *   Mobile Payments SDK payment. Call `verify`.
 * - `paid`: Square confirmed the payment; the Medusa order is being created.
 * - `completed`: paid and the Medusa order exists (`medusa_order_id`).
 * - `failed`: declined, rejected or abandoned; nothing was charged, or what
 *   was charged has been refunded (`refunded_minor`).
 * - `canceled`: a Terminal or device checkout canceled before payment.
 * - `partially_refunded` / `refunded`: after one or more refunds.
 */
export type SquarePosCheckoutStatus =
  | 'awaiting_payment'
  | 'paid'
  | 'completed'
  | 'failed'
  | 'canceled'
  | 'partially_refunded'
  | 'refunded';

export interface SquarePosCheckout {
  id: string;
  cart_id: string;
  medusa_order_id: string | null;
  square_location_id: string;
  square_order_id: string | null;
  square_payment_id: string | null;
  terminal_checkout_id: string | null;
  tender_type: SquarePosTenderType;
  status: SquarePosCheckoutStatus;
  /** What Medusa charged: total including tax, after discounts. */
  total: MoneyMinor;
  tax: MoneyMinor;
  discount: MoneyMinor;
  /** Cash tender only. */
  change_due: MoneyMinor | null;
  refunded: MoneyMinor;
  /** Square's error code or this service's reason, when `failed`. */
  failure_code: string | null;
  /** Square receipt URL once paid (Square hosts it). */
  receipt_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface SquarePosCheckoutResponse {
  checkout: SquarePosCheckout;
}

/** POST /admin/square-pos/checkouts/:id/verify */
export interface SquarePosVerifyRequest {
  /** Required for `mobile_payments_sdk`; ignored otherwise. */
  payment_id?: string;
}

/** POST /admin/square-pos/checkouts/:id/cancel: cancels a checkout still `awaiting_payment`. */
export type SquarePosCancelRequest = Record<string, never>;

/** GET /admin/square-pos/checkouts?square_location_id=…&limit=&offset= */
export interface SquarePosCheckoutListResponse {
  checkouts: SquarePosCheckout[];
  count: number;
  limit: number;
  offset: number;
}

// ------------------------------------------------------------------ refunds

/** POST /admin/square-pos/checkouts/:id/refunds */
export interface SquarePosRefundRequest {
  /** Omit for the full remaining amount. */
  amount_minor?: number;
  /** Shown on the Square refund; at most 192 characters. */
  reason: string;
  idempotency_key: string;
}

export type SquarePosRefundStatus = 'pending' | 'completed' | 'rejected' | 'failed';

export interface SquarePosRefund {
  id: string;
  checkout_id: string;
  square_refund_id: string | null;
  amount: MoneyMinor;
  status: SquarePosRefundStatus;
  reason: string;
  created_at: string;
}

export interface SquarePosRefundResponse {
  refund: SquarePosRefund;
  checkout: SquarePosCheckout;
}
