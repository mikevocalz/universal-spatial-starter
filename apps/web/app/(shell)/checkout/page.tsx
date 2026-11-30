import type { Metadata } from 'next';
import { checkoutCopy } from '@acme/app/storefront/copy/checkout';
import { CheckoutScreen } from '@acme/app/screens/commerce/CheckoutScreen';

export const metadata: Metadata = { title: checkoutCopy.title, robots: { index: false } };

export default function Page() {
  return <CheckoutScreen />;
}
