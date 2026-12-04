// Types for in-person payments through Square. The one contract callers use is
// `takePayment`, which returns a TakePaymentResult. `paid` means the Medusa
// server read the payment back from Square and settled the checkout
// (@acme/commerce/square-pos: status `paid` or `completed`); nothing on the
// device or in the browser can produce `paid` by itself.
import type {
  MoneyMinor,
  SquarePosCapabilitiesResponse,
  SquarePosCheckout,
  SquarePosCheckoutCreateRequest,
} from '@acme/commerce/square-pos';

/**
 * How the payment is collected.
 * - `terminal`: a paired Square Terminal, driven by the server (Terminal API). Works from any platform.
 * - `reader`: a Square Reader or Stand through the Mobile Payments SDK (iOS, Android).
 * - `tap_to_pay`: Tap to Pay on iPhone or Android through the Mobile Payments SDK.
 * - `web_card`: card not present, typed into the Web Payments SDK card form (web only).
 */
export type PaymentMethod = 'terminal' | 'reader' | 'tap_to_pay' | 'web_card';

export type Capability = { status: 'available' } | { status: 'unsupported'; reason: string; message: string };

export type CapabilityReport = {
  squareLocationId: string;
  /** What the Web Payments SDK needs, when the server allows card payments. */
  webPayments: SquarePosCapabilitiesResponse['web_payments'];
  methods: Record<PaymentMethod, Capability>;
};

/**
 * The credential the Mobile Payments SDK signs in with, or why the server will not issue one.
 * `accessToken` is a 24-hour token scoped to in-person payments; it lives in memory only.
 */
export type MobileCredential =
  | { status: 'issued'; accessToken: string; locationId: string; expiresAt: string }
  | { status: 'unsupported'; reason: string; message: string };

/** The Square POS routes of @acme/commerce/square-pos. Injected so tests and other hosts can supply their own. */
export interface PosClient {
  capabilities(squareLocationId: string): Promise<SquarePosCapabilitiesResponse>;
  createCheckout(request: SquarePosCheckoutCreateRequest): Promise<SquarePosCheckout>;
  verifyCheckout(id: string, paymentId?: string): Promise<SquarePosCheckout>;
  cancelCheckout(id: string): Promise<SquarePosCheckout>;
  issueMobileCredential(squareLocationId: string): Promise<MobileCredential>;
}

/** What the Mobile Payments SDK reported for one payment. `completed` still needs the server's check. */
export type DeviceOutcome =
  | { kind: 'completed'; paymentId: string }
  | { kind: 'offline'; localId: string }
  | { kind: 'canceled' }
  | { kind: 'failed'; code: string; message: string };

export type TokenizeResult = { status: 'ok'; token: string } | { status: 'error'; message: string };

/** A mounted Web Payments SDK card form (see mountSquareCardForm). */
export interface CardForm {
  tokenize(): Promise<TokenizeResult>;
  destroy(): Promise<void>;
}

export type DeviceCapabilities = Record<'reader' | 'tap_to_pay' | 'web_card', Capability>;

/** The platform half: the Mobile Payments SDK on iOS and Android, the Web Payments SDK in a browser. */
export interface DeviceSide {
  platform: 'ios' | 'android' | 'web' | 'other';
  capabilities(): Promise<DeviceCapabilities>;
  authorize(credential: { accessToken: string; locationId: string }): Promise<void>;
  /** Signs the Mobile Payments SDK out. Safe to call when it is not signed in. */
  deauthorize(): Promise<void>;
  collectCard(input: {
    amount: MoneyMinor;
    paymentAttemptId: string;
    referenceId: string;
    orderId: string;
    note?: string;
    method: 'reader' | 'tap_to_pay';
  }): Promise<DeviceOutcome>;
}

export type TakePaymentRequest = {
  /** The Medusa cart being paid. Medusa prices it; no amount is sent. */
  cartId: string;
  squareLocationId: string;
  method: PaymentMethod;
  /** One per logical attempt, 8 to 64 characters of [A-Za-z0-9_-]. A retry with the same key returns the same checkout. */
  idempotencyKey: string;
  /** Square Terminal device id; required for `terminal`. */
  deviceId?: string;
  /** Mounted card form; required for `web_card`. */
  cardForm?: CardForm;
  registerId?: string;
  note?: string;
  /** Stops waiting. A Terminal checkout is asked to cancel; Square decides whether it still can. */
  signal?: AbortSignal;
};

export type TakePaymentResult =
  | { status: 'paid'; method: PaymentMethod; checkout: SquarePosCheckout }
  | { status: 'pending'; method: PaymentMethod; checkout: SquarePosCheckout; reason: string; message: string }
  | { status: 'canceled'; method: PaymentMethod; checkout: SquarePosCheckout | null; reason: string; message: string }
  | { status: 'declined'; method: PaymentMethod; checkout: SquarePosCheckout | null; reason: string; message: string }
  | { status: 'unsupported'; method: PaymentMethod; reason: string; message: string }
  | { status: 'error'; method: PaymentMethod; checkout: SquarePosCheckout | null; reason: string; message: string };
