'use client';
import { useEffect } from 'react';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { webAppearance } from '@acme/commerce/payment/appearance';
import { useInstanceStore, useStore } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { useEffectiveScheme } from '../../providers/effective-scheme';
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
 * back to the confirmation route, where Medusa completes the cart. The
 * Element takes the kit's colours and the 8px control radius from
 * `webAppearance`, for the scheme in force.
 */
export default function StripeElement(props: PaymentFormProps) {
  const scheme = useEffectiveScheme();
  return (
    <Elements stripe={stripeFor(props.publishableKey)} options={{ clientSecret: props.clientSecret, appearance: webAppearance(scheme) }}>
      <AppearanceSync scheme={scheme} />
      <ConfirmForm {...props} />
    </Elements>
  );
}

/** A scheme change restyles the open Element in place, so typed card details stay. */
function AppearanceSync({ scheme }: { scheme: 'light' | 'dark' }) {
  const elements = useElements();
  useEffect(() => {
    elements?.update({ appearance: webAppearance(scheme) });
  }, [elements, scheme]);
  return null;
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
