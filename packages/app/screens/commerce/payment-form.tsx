'use client';
import { lazy, Suspense } from 'react';
import { Text } from '@acme/ui/tw';
import { checkoutCopy } from '../../storefront/copy/checkout';
import type { PaymentFormProps } from './payment-form.types';

// Web: Stripe's Payment Element, loaded only when the payment step opens, so
// no other route ships Stripe.js. The native build uses PaymentSheet
// (payment-form.native.tsx).
const StripeElement = lazy(() => import('./stripe-element.web'));

export function PaymentForm(props: PaymentFormProps) {
  return (
    <Suspense fallback={<Text className="font-sans text-base text-text-muted">{checkoutCopy.paymentLoading}</Text>}>
      <StripeElement {...props} />
    </Suspense>
  );
}
