'use client';
import { lazy } from 'react';

export const CheckoutEntry = lazy(() =>
  import('@acme/app/screens/commerce/CheckoutScreen').then(({ CheckoutScreen }) => ({ default: CheckoutScreen })),
);
