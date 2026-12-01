'use client';
import { Paragraph } from '@acme/ui/html/elements';
// The web payment form. Only this wrapper is in the importing route's chunk:
// the Stripe libraries (@stripe/stripe-js, @stripe/react-stripe-js) load in a
// separate chunk the first time the form renders, so a route that never shows
// checkout never downloads them (docs/adr/0015-commerce-and-stripe-boundary.md).
import { lazy, Suspense } from 'react';
import { readStripePublishableKey } from '../src/stripe-key.ts';
import type { StripePaymentProps } from './types.ts';

export type { StripePaymentProps } from './types.ts';

const StripeForm = lazy(() => import('./StripeForm.web.tsx').then((module) => ({ default: module.StripeForm })));

export function StripePayment(props: StripePaymentProps) {
  const key = readStripePublishableKey(props.publishableKey);
  if (key.kind !== 'ready') {
    return (
      <Paragraph role="status" data-testid="stripe-payment-unconfigured">
        Card payment is not configured. {key.reason}
      </Paragraph>
    );
  }
  return (
    <Suspense fallback={<Paragraph role="status">Loading secure payment form…</Paragraph>}>
      <StripeForm {...props} publishableKey={key.publishableKey} />
    </Suspense>
  );
}
