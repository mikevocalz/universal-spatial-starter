import type { PaymentSession } from '../src/types.ts';

/** The props both payment forks take, so a screen mounts one component on every platform. */
export interface StripePaymentProps {
  /** The session `startCheckout` answered. Only `provider: 'stripe'` mounts a form. */
  readonly session: Extract<PaymentSession, { provider: 'stripe' }>;
  /**
   * The raw publishable key: `process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
   * on the web, `process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` on native.
   * Checked with `readStripePublishableKey`; without one the component says
   * card payment is not configured.
   */
  readonly publishableKey: string | undefined;
  /** The business name on the payment sheet and in wallets. */
  readonly merchantDisplayName: string;
  /**
   * Web: where Stripe sends the buyer back after a redirect method or a 3-D
   * Secure page (an absolute https URL on this site, the confirmation route).
   * Native: the app's deep link for the same, e.g. `atelier://checkout/return`.
   */
  readonly returnUrl: string;
  /** ISO 3166-1 alpha-2 country of the Stripe account, for Apple Pay and Google Pay. Default `US`. */
  readonly merchantCountryCode?: string;
  /** Native only: the Apple Pay merchant id from the build config. Without it Apple Pay is not offered. */
  readonly merchantIdentifier?: string;
  /**
   * Stripe accepted the payment attempt. This is not "paid": the caller now
   * polls `pollOrderStatus` and shows only what the backend answers.
   */
  readonly onSubmitted: () => void;
  /** The buyer closed the sheet. Nothing was charged. */
  readonly onCancel?: () => void;
  /** Stripe declined or failed; `message` is Stripe's text for the buyer. */
  readonly onFailed?: (message: string) => void;
  /** Defaults to the light scheme. */
  readonly scheme?: 'light' | 'dark';
}
