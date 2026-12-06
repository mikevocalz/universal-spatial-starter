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
// - Auth: a Medusa admin session cookie or `Authorization: Bearer <jwt>` from
//   POST /auth/user/emailpass (what a native register keeps in memory).
// - Every route answers for the organization of the signed-in staff member
//   only. A location or checkout of another merchant answers 404, and a
//   route the staff member's POS role does not allow answers 403 `forbidden`.

/** Base path of the routes, relative to the Medusa backend URL. */
export const SQUARE_POS_BASE_PATH = '/admin/square-pos' as const;

/** ISO 4217 currency code, upper case (for example `USD`). */
export type CurrencyCode = string;

export interface MoneyMinor {
  /** Integer amount in the currency's minor unit. */
  amount: number;
  currency: CurrencyCode;
}

/**
 * Error body of every 4xx and 5xx answer: Medusa's own `{ type, message }`
 * (what its error handler sends for every route) plus `code` for the reasons
 * these routes define. Medusa's own refusals (a missing session, a malformed
 * request it rejects first) carry no `code`. Show the user a message chosen
 * by `code`, falling back to `type`.
 */
export interface SquarePosError {
  /** Medusa's error type: `invalid_data`, `not_found`, `not_allowed`, `conflict`, `payment_authorization_error`, `unexpected_state`, `unauthorized`. */
  type: string;
  code?: SquarePosErrorCode;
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
  | 'catalog_search_unavailable'
  /** Square declined or rejected the payment. The checkout is `failed`; start a new attempt with a new key. */
  | 'payment_declined'
  /** The cart is already completed or another checkout for it is in progress. */
  | 'conflict'
  /** Medusa's totals and Square's order total differ; nothing was charged. */
  | 'amount_mismatch'
  | 'out_of_stock'
  /** The capability is not enabled for this merchant, location or platform. */
  | 'unsupported'
  /** The signed-in staff member's POS role does not include the permission this route needs. */
  | 'forbidden'
  /** A cash tender or cash movement needs an open register session on that register. */
  | 'register_closed';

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
  | 'payments_gift_card'
  | 'split_tender'
  | 'refunds'
  | 'register_sessions'
  | 'cash_drawer_shifts'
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
  /**
   * What the Web Payments SDK needs to load on this register, or null unless
   * `payments_card` is enabled. The application id and location id are public
   * identifiers in Square's design; they are served only through this
   * authenticated route, never through a public build variable. `script_url`
   * follows the server's Square environment (Sandbox:
   * https://sandbox.web.squarecdn.com/v1/square.js, per
   * https://developer.squareup.com/docs/web-payments/take-card-payment).
   */
  web_payments: { application_id: string; location_id: string; script_url: string } | null;
}

// ------------------------------------------------------------------ catalog

/** GET /admin/square-pos/catalog query string. */
export interface SquarePosCatalogQuery {
  square_location_id: string;
  /** Ranked lookup in the staff index. */
  q?: string;
  /** Exact live SKU or barcode lookup, independent of the index. */
  code?: string;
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
  /** Only ranked results use this indicator. Hidden or stale hits are not returned. */
  has_more?: boolean;
  limit: number;
  offset: number;
}


// ------------------------------------------------------------------ staff permissions

/** What a POS role may do. Every POS route checks one of these on the server. */
export type SquarePosPermission =
  | 'sell'
  | 'refund'
  | 'void'
  | 'manual_discount'
  | 'register_open_close'
  | 'cash_movement'
  | 'view_reports'
  | 'manage_staff';

/**
 * - `manager`: every permission.
 * - `cashier`: sell, register_open_close, cash_movement.
 * - `viewer`: view_reports.
 */
export type SquarePosRole = 'manager' | 'cashier' | 'viewer';

/** GET /admin/square-pos/me?square_location_id=… */
export interface SquarePosStaffResponse {
  user_id: string;
  organization_id: string;
  /** Null when the staff member has no POS role in this organization: show nothing but a sign-in hint. */
  role: SquarePosRole | null;
  permissions: SquarePosPermission[];
}

/** PUT /admin/square-pos/staff/:user_id (needs `manage_staff`). */
export interface SquarePosStaffUpdateRequest {
  square_location_id: string;
  /** Null removes the staff member's POS access. */
  role: SquarePosRole | null;
}

/** GET /admin/square-pos/staff?square_location_id=… (needs `manage_staff`). */
export interface SquarePosStaffListResponse {
  staff: { user_id: string; email: string | null; role: SquarePosRole; updated_at: string }[];
}

// ------------------------------------------------------------------ checkouts

/**
 * One way the customer pays part or all of the total.
 * - `card`: a one-time `source_id` from Square's Web Payments SDK (card, Apple
 *   Pay, Google Pay), plus its buyer verification token when the SDK gave one.
 * - `gift_card`: a Square gift card `source_id` from the Web Payments SDK
 *   GiftCard method. Needs the `payments_gift_card` capability.
 * - `cash`: the cash the customer handed over. Needs an open register session
 *   on `register_id`; the change due comes back in the checkout.
 * - `terminal`: the server sends a Terminal checkout to a paired Square
 *   Terminal; the checkout answers `awaiting_payment` until `verify` sees it paid.
 * - `mobile_payments_sdk`: the native Mobile Payments SDK takes the payment on
 *   the device against `square_order_id`; then call `verify` with its payment id.
 *
 * `amount_minor` is the part of the total this tender pays. With one tender
 * it may be omitted (the whole total). With several (split tender: card,
 * gift card and cash only, at most 4) every tender names its amount and the
 * amounts add up to the total exactly.
 */
export type SquarePosTender =
  | { type: 'card'; source_id: string; verification_token?: string; amount_minor?: number }
  | { type: 'gift_card'; source_id: string; amount_minor?: number }
  | { type: 'cash'; amount_tendered_minor: number; amount_minor?: number }
  | { type: 'terminal'; device_id: string }
  | { type: 'mobile_payments_sdk' };

export type SquarePosTenderType = SquarePosTender['type'];

/** POST /admin/square-pos/checkouts (needs `sell`). */
export interface SquarePosCheckoutCreateRequest {
  /** A Medusa cart whose region matches the location's region. Medusa prices it. */
  cart_id: string;
  square_location_id: string;
  /** The register taking the sale. Required when a tender is cash. */
  register_id?: string;
  /** One to four tenders. Terminal and Mobile Payments SDK tenders must be alone. */
  tenders: SquarePosTender[];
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
 * - `paid`: Square confirmed every payment; the Medusa order is being created.
 * - `completed`: paid and the Medusa order exists (`medusa_order_id`).
 * - `failed`: declined, rejected or abandoned. Payments already approved for
 *   the same checkout were canceled or refunded (`refunded`), so nothing stays charged.
 * - `canceled`: canceled before payment.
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

export type SquarePosPaymentStatus = 'approved' | 'completed' | 'canceled' | 'failed' | 'pending';

/** One Square payment of a checkout. A split tender has several. */
export interface SquarePosPayment {
  square_payment_id: string;
  tender_type: SquarePosTenderType;
  amount: MoneyMinor;
  status: SquarePosPaymentStatus;
  /** Card or gift card only, from Square: brand and last four digits. */
  card_brand: string | null;
  last_4: string | null;
  /** Cash only. */
  amount_tendered: MoneyMinor | null;
  change_due: MoneyMinor | null;
  receipt_url: string | null;
}

export interface SquarePosCheckout {
  id: string;
  cart_id: string;
  medusa_order_id: string | null;
  square_location_id: string;
  register_id: string | null;
  register_session_id: string | null;
  square_order_id: string | null;
  terminal_checkout_id: string | null;
  payments: SquarePosPayment[];
  status: SquarePosCheckoutStatus;
  /** What Medusa charged: total including tax, after discounts. */
  total: MoneyMinor;
  tax: MoneyMinor;
  discount: MoneyMinor;
  refunded: MoneyMinor;
  /** Square's error code or this service's reason, when `failed`. */
  failure_code: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface SquarePosCheckoutResponse {
  checkout: SquarePosCheckout;
}

/** POST /admin/square-pos/checkouts/:id/verify (needs `sell`). */
export interface SquarePosVerifyRequest {
  /** Required for `mobile_payments_sdk`; ignored otherwise. */
  payment_id?: string;
}

/** POST /admin/square-pos/checkouts/:id/cancel (needs `void`): cancels a checkout before it is paid. */
export type SquarePosCancelRequest = Record<string, never>;

/** GET /admin/square-pos/checkouts?square_location_id=…&status=&limit=&offset= (needs `sell` or `view_reports`). */
export interface SquarePosCheckoutListResponse {
  checkouts: SquarePosCheckout[];
  count: number;
  limit: number;
  offset: number;
}

// ------------------------------------------------------------------ refunds

/** POST /admin/square-pos/checkouts/:id/refunds (needs `refund`). */
export interface SquarePosRefundRequest {
  /** Omit for the full remaining amount. Spread over the checkout's payments, newest first. */
  amount_minor?: number;
  /** Shown on the Square refund; at most 192 characters. */
  reason: string;
  idempotency_key: string;
  /** Required when the refund goes back to a cash payment: the register paying it out. */
  register_id?: string;
  /**
   * Interac debit (Canada) only: the Square Terminal the buyer taps the card on
   * (Terminal API CreateTerminalRefund). Allowed only for a Terminal checkout in
   * CAD; the refund stays `pending` until the buyer completes it on the device.
   */
  device_id?: string;
}

export type SquarePosRefundStatus = 'pending' | 'completed' | 'rejected' | 'failed';

export interface SquarePosRefund {
  id: string;
  checkout_id: string;
  square_refund_id: string | null;
  /** The Terminal refund, for an Interac refund taken on a Square Terminal. */
  terminal_refund_id: string | null;
  square_payment_id: string;
  amount: MoneyMinor;
  status: SquarePosRefundStatus;
  reason: string;
  created_at: string;
}

export interface SquarePosRefundResponse {
  refunds: SquarePosRefund[];
  checkout: SquarePosCheckout;
}

// ------------------------------------------------------------------ gift cards

/** POST /admin/square-pos/gift-cards/lookup (needs `sell`; capability `gift_cards`). The GAN is sent in the body, never in a URL. */
export interface SquarePosGiftCardLookupRequest {
  square_location_id: string;
  gan: string;
}

export interface SquarePosGiftCardLookupResponse {
  gift_card_id: string;
  state: 'ACTIVE' | 'DEACTIVATED' | 'BLOCKED' | 'PENDING';
  balance: MoneyMinor;
  /** The last four characters only; the full number is never returned. */
  gan_last_4: string;
}

// ------------------------------------------------------------------ registers

/**
 * A register session: one cash drawer from opening float to closing count.
 * The starter keeps these in Postgres (Square's Cash Drawers API is read
 * only). One register has at most one open session. Expected cash is the
 * float plus cash sales and paid-in, minus change given, cash refunds and
 * paid-out; the variance is counted minus expected.
 */
export interface SquarePosRegisterSession {
  id: string;
  square_location_id: string;
  register_id: string;
  status: 'open' | 'closed';
  opened_by: string;
  opened_at: string;
  opening_float: MoneyMinor;
  cash_sales: MoneyMinor;
  cash_refunds: MoneyMinor;
  paid_in: MoneyMinor;
  paid_out: MoneyMinor;
  expected_cash: MoneyMinor;
  /** Set at close. */
  counted_cash: MoneyMinor | null;
  variance: MoneyMinor | null;
  closed_by: string | null;
  closed_at: string | null;
  note: string | null;
}

export interface SquarePosRegisterSessionResponse {
  session: SquarePosRegisterSession;
}

/** POST /admin/square-pos/registers/:register_id/open (needs `register_open_close`). */
export interface SquarePosRegisterOpenRequest {
  square_location_id: string;
  opening_float_minor: number;
  idempotency_key: string;
}

/** GET /admin/square-pos/registers/:register_id/current?square_location_id=… answers 404 `register_closed` when none is open. */
export type SquarePosRegisterCurrentResponse = SquarePosRegisterSessionResponse;

/** POST /admin/square-pos/register-sessions/:id/cash-movements (needs `cash_movement`). */
export interface SquarePosCashMovementRequest {
  type: 'paid_in' | 'paid_out';
  amount_minor: number;
  reason: string;
  idempotency_key: string;
}

export interface SquarePosCashMovement {
  id: string;
  session_id: string;
  type: 'paid_in' | 'paid_out' | 'cash_sale' | 'change_given' | 'cash_refund';
  amount: MoneyMinor;
  reason: string | null;
  checkout_id: string | null;
  created_by: string;
  created_at: string;
}

export interface SquarePosCashMovementResponse {
  movement: SquarePosCashMovement;
  session: SquarePosRegisterSession;
}

/** POST /admin/square-pos/register-sessions/:id/close (needs `register_open_close`). */
export interface SquarePosRegisterCloseRequest {
  counted_cash_minor: number;
  note?: string;
}

/** GET /admin/square-pos/register-sessions?square_location_id=…&register_id=&status=&limit=&offset= */
export interface SquarePosRegisterSessionListResponse {
  sessions: SquarePosRegisterSession[];
  count: number;
  limit: number;
  offset: number;
}

/** GET /admin/square-pos/register-sessions/:id/movements */
export interface SquarePosCashMovementListResponse {
  movements: SquarePosCashMovement[];
}

/**
 * GET /admin/square-pos/cash-drawer-shifts?square_location_id=…&begin_time=&end_time=
 * Square POS drawer shifts, read only, when the merchant granted CASH_DRAWER_READ
 * (capability `cash_drawer_shifts`). These are Square's own drawers, separate
 * from the register sessions above.
 */
export interface SquarePosCashDrawerShiftListResponse {
  shifts: {
    id: string;
    state: string;
    opened_at: string | null;
    ended_at: string | null;
    closed_at: string | null;
    opened_cash: MoneyMinor | null;
    expected_cash: MoneyMinor | null;
    closed_cash: MoneyMinor | null;
    description: string | null;
  }[];
  cursor: string | null;
}

// ------------------------------------------------------------------ devices

/**
 * POST /admin/square-pos/devices/codes (needs `manage_staff`; Square permission
 * DEVICE_CREDENTIAL_MANAGEMENT): a Terminal API pairing code for the location.
 * `code` is what staff type on the Square Terminal; it is answered once and not stored.
 */
export interface SquarePosDeviceCodeCreateRequest {
  square_location_id: string;
  /** Shown in the Square Dashboard; 1 to 128 characters. */
  name: string;
  idempotency_key: string;
}

export interface SquarePosDeviceCode {
  id: string;
  name: string | null;
  status: string | null;
  device_id: string | null;
  pair_by: string | null;
}

export interface SquarePosDeviceCodeCreateResponse {
  device_code: SquarePosDeviceCode & { code: string };
}

/** GET /admin/square-pos/devices/codes?square_location_id=… (needs `manage_staff`): pairing codes and their status, without the codes. */
export interface SquarePosDeviceCodeListResponse {
  device_codes: SquarePosDeviceCode[];
}

/** GET /admin/square-pos/devices?square_location_id=… (Square Devices API: DEVICES_READ, and DEVICE_CREDENTIAL_MANAGEMENT for device codes). */
export interface SquarePosDeviceListResponse {
  devices: { id: string; name: string | null; status: string | null; product_type: string | null }[];
}

/**
 * POST /admin/square-pos/devices/mobile-credential: what a staff device's
 * Square Mobile Payments SDK signs in with
 * (https://developer.squareup.com/docs/mobile-payments-sdk/ios/configure-authorize).
 * Needs the `cashier` or `manager` role at the location and an open register
 * session there; a location of another organization answers 404, no open
 * register 409 `register_closed`. Answered with `Cache-Control: no-store`.
 */
export interface SquarePosMobileCredentialRequest {
  square_location_id: string;
}

/**
 * A 24-hour OAuth access token holding only MERCHANT_PROFILE_READ,
 * PAYMENTS_WRITE and PAYMENTS_WRITE_IN_PERSON (ObtainToken `short_lived` and
 * `scopes`). Keep it in memory only: never in storage, the Keychain or logs.
 * Sign the SDK out when the register closes, the staff member signs out or
 * `expires_at` passes.
 */
export interface SquarePosMobileCredentialResponse {
  access_token: string;
  location_id: string;
  /** ISO 8601. */
  expires_at: string;
}

// ------------------------------------------------------------------ synchronization (admin)

/** Query string shared by the /admin/square-sync list routes. */
export interface SquareSyncListQuery {
  binding_id?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export interface SquareSyncPage<T> {
  rows: T[];
  count: number;
  limit: number;
  offset: number;
}

/** GET /admin/square-sync/variations */
export interface SquareSyncVariationRow {
  id: string;
  binding_id: string;
  square_item_id: string;
  square_variation_id: string;
  square_version: string;
  sku: string | null;
  variant_id: string;
  inventory_item_id: string | null;
  source: 'sku_match' | 'manual' | 'medusa_export' | 'square_import';
  updated_at: string;
}

/** GET /admin/square-sync/customers (no email: only a hash is stored). */
export interface SquareSyncCustomerRow {
  id: string;
  binding_id: string;
  square_customer_id: string;
  square_version: string;
  customer_id: string | null;
  square_deleted: boolean;
  updated_at: string;
}

/** GET /admin/square-sync/orders */
export interface SquareSyncOrderRow {
  id: string;
  binding_id: string;
  square_order_id: string;
  square_version: string;
  location_id: string | null;
  state: string;
  total_minor: number | null;
  tax_minor: number | null;
  discount_minor: number | null;
  currency: string | null;
  medusa_order_id: string | null;
  updated_at: string;
}

/** GET /admin/square-sync/inbox (`status=failed` lists the failed jobs). */
export interface SquareSyncInboxRow {
  id: string;
  binding_id: string | null;
  event_id: string;
  event_type: string;
  occurred_at: string;
  status: 'pending' | 'processed' | 'ignored' | 'conflict' | 'failed';
  status_reason: string | null;
  attempts: number;
  duplicate_count: number;
  updated_at: string;
}

/** GET /admin/square-sync/outbox */
export interface SquareSyncOutboxRow {
  id: string;
  binding_id: string;
  kind: string;
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  attempts: number;
  last_error: string | null;
  next_attempt_at: string | null;
  sent_at: string | null;
  updated_at: string;
}

/** GET /admin/square-sync/conflicts */
export interface SquareSyncConflictRow {
  id: string;
  binding_id: string;
  kind: string;
  subject: string;
  detail: Record<string, unknown>;
  status: 'open' | 'resolved';
  occurrences: number;
  updated_at: string;
}

/** GET /admin/square-sync/audit: who or what changed sync state, newest first. */
export interface SquareSyncAuditRow {
  id: string;
  binding_id: string | null;
  actor: string;
  action: string;
  subject: string | null;
  detail: Record<string, unknown>;
  created_at: string;
}

/**
 * Replay and retry, all POST, all answering `{ ok: boolean }`:
 * /admin/square-sync/inbox/:id/replay, /admin/square-sync/outbox/:id/retry,
 * /admin/square-sync/conflicts/:id/resolve.
 */
export interface SquareSyncActionResponse {
  ok: boolean;
}

/** Per-merchant sync settings. GET and POST /admin/square-sync/bindings/:id/settings. */
export interface SquareSyncSettings {
  /** Which side owns products, variants and prices. `medusa` pushes to Square; `square` only maps by SKU. */
  catalog_source: 'medusa' | 'square' | 'none';
  /** Import Square customers and link them to Medusa customers by email. */
  customers: 'link_by_email' | 'none';
  /** Import Square POS orders, payments and refunds as records. */
  orders: 'import' | 'none';
}

// ------------------------------------------------------------------ carts

/**
 * A Medusa cart built by staff for a POS sale. Medusa's cart workflows price
 * it; the region and sales channel come from the Square location's mapping,
 * never from the caller. A cart belongs to the organization whose staff
 * member created it; another organization's cart id answers 404. All routes
 * need `sell`; promotions need `manual_discount`.
 *
 * POST   /admin/square-pos/carts                         SquarePosCartCreateRequest
 * GET    /admin/square-pos/carts/:id
 * POST   /admin/square-pos/carts/:id/lines               SquarePosCartLineAddRequest
 * POST   /admin/square-pos/carts/:id/lines/:line_id      SquarePosCartLineUpdateRequest (quantity 0 removes the line)
 * POST   /admin/square-pos/carts/:id/promotions          SquarePosCartPromotionRequest
 * DELETE /admin/square-pos/carts/:id/promotions/:code
 * POST   /admin/square-pos/carts/:id/customer            SquarePosCartCustomerRequest
 * All answer SquarePosCartResponse.
 */
export interface SquarePosCartLine {
  id: string;
  variant_id: string;
  product_title: string;
  variant_title: string | null;
  sku: string | null;
  quantity: number;
  unit_price: MoneyMinor;
  /** Line total after discounts, tax included. */
  total: MoneyMinor;
}

export interface SquarePosCart {
  id: string;
  square_location_id: string;
  region_id: string;
  currency: CurrencyCode;
  lines: SquarePosCartLine[];
  subtotal: MoneyMinor;
  discount_total: MoneyMinor;
  tax_total: MoneyMinor;
  total: MoneyMinor;
  promo_codes: string[];
  customer: { customer_id: string | null; email: string | null; square_customer_id: string | null } | null;
  /** Set once a checkout completed the cart; the cart is then read only. */
  completed_at: string | null;
}

export interface SquarePosCartResponse {
  cart: SquarePosCart;
}

export interface SquarePosCartCreateRequest {
  square_location_id: string;
}

export interface SquarePosCartLineAddRequest {
  variant_id: string;
  /** 1 to 999. */
  quantity: number;
}

export interface SquarePosCartLineUpdateRequest {
  /** 0 to 999; 0 removes the line. */
  quantity: number;
}

export interface SquarePosCartPromotionRequest {
  code: string;
}

/** Exactly one of the two. An email that matches no Medusa customer is set on the cart only. */
export type SquarePosCartCustomerRequest = { square_customer_id: string; email?: never } | { email: string; square_customer_id?: never };
