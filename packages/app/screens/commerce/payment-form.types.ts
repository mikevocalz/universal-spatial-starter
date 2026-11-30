export interface PaymentFormProps {
  /** The PaymentIntent client secret from Medusa's Stripe payment session. */
  readonly clientSecret: string;
  /** Stripe's publishable key (pk_…). */
  readonly publishableKey: string;
  /** Called once Stripe reports the payment authorised; places the order in Medusa. */
  readonly onConfirmed: () => Promise<void>;
  /** A failed or cancelled confirmation, in words the shopper can act on. */
  readonly onFailed: (message: string) => void;
  readonly busy: boolean;
}
