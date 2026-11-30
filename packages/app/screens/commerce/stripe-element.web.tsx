'use client';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { useInstanceStore, useStore } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { PressAction } from './parts';
import type { PaymentFormProps } from './payment-form.types';

const loaded = new Map<string, Promise<Stripe | null>>();
const stripeFor = (key: string) => {
  if (!loaded.has(key)) loaded.set(key, loadStripe(key));
  return loaded.get(key)!;
};

/**
 * Stripe's Payment Element on the PaymentIntent Medusa's Stripe provider
 * opened (`pp_stripe_stripe`). `redirect: 'if_required'` keeps card payments
 * on the page; a method that must redirect (3-D Secure in some banks) comes
 * back to the confirmation route, where Medusa completes the cart.
 */
export default function StripeElement(props: PaymentFormProps) {
  return (
    <Elements stripe={stripeFor(props.publishableKey)} options={{ clientSecret: props.clientSecret, appearance: { theme: 'flat' } }}>
      <ConfirmForm {...props} />
    </Elements>
  );
}

function ConfirmForm({ onConfirmed, onFailed, busy }: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  // Stripe's confirmation runs before the store is busy; this keeps a second click out meanwhile.
  const submitting = useInstanceStore(() => ({ on: false }));
  const confirming = useStore(submitting, (s) => s.on);
  const pay = async () => {
    if (!stripe || !elements || busy || submitting.getState().on) return;
    submitting.setState({ on: true });
    try {
      const { error } = await stripe.confirmPayment({
        elements,
        redirect: 'if_required',
        confirmParams: { return_url: `${window.location.origin}/checkout/confirm-order` },
      });
      if (error) onFailed(error.type === 'card_error' || error.type === 'validation_error' ? (error.message ?? checkoutCopy.paymentFailed) : checkoutCopy.paymentFailed);
      else await onConfirmed();
    } catch {
      onFailed(checkoutCopy.paymentFailed);
    } finally {
      submitting.setState({ on: false });
    }
  };
  return (
    <View className="gap-4">
      <PaymentElement />
      <PressAction label={busy || confirming ? checkoutCopy.placing : checkoutCopy.payWithCard} busy={busy || confirming || !stripe} onPress={() => void pay()} />
    </View>
  );
}
