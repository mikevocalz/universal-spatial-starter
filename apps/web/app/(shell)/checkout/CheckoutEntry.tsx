'use client';
import { lazy } from 'react';

const LazyCheckoutScreen = lazy(() =>
  import('@acme/app/screens/commerce/CheckoutScreen').then(({ CheckoutScreen }) => ({ default: CheckoutScreen })),
);

// Export a component across the Next.js client boundary, not a lazy object.
// React resolves that boundary lazily already and rejects a nested lazy type.
export function CheckoutEntry() {
  return <LazyCheckoutScreen />;
}
