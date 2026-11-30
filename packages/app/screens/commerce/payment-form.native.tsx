import { initPaymentSheet, initStripe, presentPaymentSheet } from '@stripe/stripe-react-native';
import { APP_SCHEME } from '@acme/auth';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { PressAction } from './parts';
import type { PaymentFormProps } from './payment-form.types';

let initialised: string | null = null;

/**
 * Stripe's PaymentSheet on iOS and Android, over the PaymentIntent Medusa's
 * Stripe provider opened. The sheet is Stripe's native UI; the app never
 * handles card numbers. `returnURL` brings the shopper back from a bank's
 * 3-D Secure page.
 */
export function PaymentForm({ clientSecret, publishableKey, onConfirmed, onFailed, busy }: PaymentFormProps) {
  const pay = async () => {
    if (busy) return;
    if (initialised !== publishableKey) {
      await initStripe({ publishableKey, urlScheme: APP_SCHEME });
      initialised = publishableKey;
    }
    const init = await initPaymentSheet({
      paymentIntentClientSecret: clientSecret,
      merchantDisplayName: 'ATELIER',
      returnURL: `${APP_SCHEME}://checkout/confirm-order`,
    });
    if (init.error) return onFailed(checkoutCopy.paymentFailed);
    const result = await presentPaymentSheet();
    if (result.error) return onFailed(result.error.code === 'Canceled' ? checkoutCopy.paymentCancelled : (result.error.message ?? checkoutCopy.paymentFailed));
    await onConfirmed();
  };
  return <PressAction label={busy ? checkoutCopy.placing : checkoutCopy.payWithCard} busy={busy} onPress={() => void pay()} />;
}
