/**
 * The billing seam. Every surface (App Store, Google Play, RevenueCat Web
 * Billing, a headset with no store billing, an unconfigured build) implements
 * one `BillingAdapter`, so screens never branch on the SDK.
 *
 * Everything an adapter returns is a client-side hint. Access to premium
 * features is decided by the backend (`@acme/entitlements`, docs/adr/0014).
 */

/** Where purchases happen for this build. */
export type BillingSurface =
  /** iPhone, iPad, Mac Catalyst: StoreKit through RevenueCat. */
  | 'app_store'
  /** Android phones, tablets, foldables: Google Play Billing through RevenueCat. */
  | 'play_store'
  /** Browser: RevenueCat Web Billing (Stripe as the gateway). */
  | 'web_billing'
  /**
   * Meta Horizon OS or PICO: no Google Play Billing, and RevenueCat supports
   * neither store. Status and sign-in only; no purchase and no outbound link.
   */
  | 'xr_account_only'
  /** No key, a rejected key, or an unsupported runtime. */
  | 'none';

export type BillingStatus = 'unconfigured' | 'configuring' | 'ready' | 'error';

export interface BillingCapabilities {
  readonly surface: BillingSurface;
  /** The customer can buy here. */
  readonly purchase: boolean;
  /** Store restore (App Store / Play receipt re-sync). */
  readonly restore: boolean;
  /** A RevenueCat-designed paywall can be presented (native only). */
  readonly paywall: boolean;
  /** RevenueCat Customer Center can be presented (native only). */
  readonly customerCenter: boolean;
  /** The adapter can read CustomerInfo from RevenueCat. */
  readonly customerInfo: boolean;
}

export type StoreName = 'app_store' | 'play_store' | 'rc_billing' | 'stripe' | 'promotional' | 'test_store' | 'other';

export type EntitlementPeriodType = 'normal' | 'trial' | 'intro' | 'prepaid' | 'unknown';

/** One RevenueCat entitlement, normalized from either SDK. Dates are epoch milliseconds. */
export interface BillingEntitlement {
  readonly identifier: string;
  readonly isActive: boolean;
  readonly willRenew: boolean;
  readonly periodType: EntitlementPeriodType;
  readonly store: StoreName;
  readonly productIdentifier: string;
  readonly isSandbox: boolean;
  readonly latestPurchaseAt: number | null;
  readonly expiresAt: number | null;
  readonly unsubscribeDetectedAt: number | null;
  readonly billingIssueDetectedAt: number | null;
}

/** The slice of RevenueCat CustomerInfo the app reads. */
export interface BillingCustomerInfo {
  /** Every entitlement the customer has ever had, active or not, by id. */
  readonly entitlements: Readonly<Record<string, BillingEntitlement>>;
  /** Store or portal page for this customer's subscription; null when there is none. */
  readonly managementUrl: string | null;
  /** When RevenueCat produced this snapshot. */
  readonly requestedAt: number;
}

export interface BillingPackage {
  /** RevenueCat package id, e.g. `$rc_annual`. */
  readonly id: string;
  readonly productId: string;
  /** Store-localized price string, e.g. "$79.99" or "79,99 €". Never computed by the app. */
  readonly priceString: string;
  /** ISO 4217 code from the store. */
  readonly currencyCode: string;
  /** ISO 8601 period from the store (P1Y), or null for non-subscriptions. */
  readonly period: string | null;
  readonly title: string;
}

export interface BillingOffering {
  readonly id: string;
  readonly packages: readonly BillingPackage[];
}

export type PurchaseOutcome =
  | { readonly kind: 'purchased'; readonly customerInfo: BillingCustomerInfo }
  | { readonly kind: 'cancelled' }
  /** Ask to Buy, SCA or a slow card: the store will finish it later. */
  | { readonly kind: 'pending' };

export type PaywallOutcome = 'purchased' | 'restored' | 'cancelled' | 'not_presented' | 'error';

export type BillingErrorCode =
  | 'not_configured'
  | 'not_supported'
  | 'network'
  | 'store_problem'
  | 'payment_pending'
  | 'not_allowed'
  | 'already_owned'
  | 'receipt_in_use'
  | 'invalid_key'
  | 'unknown';

/** An error with a code the UI can map to copy. `cause` is never shown. */
export class BillingError extends Error {
  readonly code: BillingErrorCode;
  constructor(code: BillingErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'BillingError';
    this.code = code;
  }
}

export type CustomerInfoListener = (info: BillingCustomerInfo) => void;

export interface BillingAdapter {
  readonly capabilities: BillingCapabilities;
  /** Status after `configure` settles; `unconfigured` adapters stay there. */
  readonly status: BillingStatus;
  /** Why the adapter is unconfigured or in error, for the dev warning and the UI. */
  readonly reason: string | null;
  /**
   * Starts the SDK. Idempotent. `appUserId` is the canonical account id when
   * one is known at start; otherwise RevenueCat makes an anonymous id.
   */
  configure(options?: { appUserId?: string | null }): Promise<void>;
  /** Moves the session to an account id (Better Auth user id, opaque). */
  logIn(appUserId: string): Promise<BillingCustomerInfo | null>;
  /** Returns to an anonymous RevenueCat id, for sign-out. */
  logOut(): Promise<void>;
  /** True while the RevenueCat app user id is anonymous. */
  isAnonymous(): boolean;
  getOfferings(): Promise<BillingOffering | null>;
  purchasePackage(packageId: string): Promise<PurchaseOutcome>;
  restore(): Promise<BillingCustomerInfo | null>;
  getCustomerInfo(): Promise<BillingCustomerInfo | null>;
  /** Native RevenueCat paywall for the configured offering. */
  presentPaywall(): Promise<PaywallOutcome>;
  /** Native RevenueCat Customer Center. Resolves when it closes. */
  presentCustomerCenter(): Promise<void>;
  /** The store or Web Billing portal page, or null. Never a purchase link. */
  manageSubscriptionUrl(): Promise<string | null>;
  /** Subscribes to CustomerInfo pushes; returns the unsubscribe. */
  onCustomerInfo(listener: CustomerInfoListener): () => void;
}
