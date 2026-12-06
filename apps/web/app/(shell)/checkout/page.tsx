import type { Metadata } from 'next';
import { checkoutCopy } from '@acme/app/storefront/copy/checkout';
import { Suspense } from 'react';
import { CheckoutEntry } from './CheckoutEntry';

export const metadata: Metadata = { title: checkoutCopy.title, robots: { index: false } };

export default function Page() {
  return <Suspense><CheckoutEntry /></Suspense>;
}
