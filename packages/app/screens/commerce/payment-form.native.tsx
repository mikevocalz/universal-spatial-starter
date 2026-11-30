import { initPaymentSheet, initStripe, presentPaymentSheet } from '@stripe/stripe-react-native';
import { APP_SCHEME } from '@acme/auth';
import { useInstanceStore, useStore } from '@acme/ui';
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
  // The sheet is open before the store is busy; this keeps a second tap out meanwhile.
  const submitting = useInstanceStore(() => ({ on: false }));
  const presenting = useStore(submitting, (s) => s.on);
  const pay = async () => {
    if (busy || submitting.getState().on) return;
    submitting.setState({ on: true });
    try {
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
    } catch {
      onFailed(checkoutCopy.paymentFailed);
    } finally {
      submitting.setState({ on: false });
    }
  };
  return <PressAction label={busy || presenting ? checkoutCopy.placing : checkoutCopy.payWithCard} busy={busy || presenting} onPress={() => void pay()} />;
}
