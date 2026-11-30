import type { Metadata } from 'next';
import { checkoutCopy } from '@acme/app/storefront/copy/checkout';
import { ConfirmationScreen } from '@acme/app/screens/commerce/ConfirmationScreen';

export const metadata: Metadata = { title: checkoutCopy.confirmedTitle, robots: { index: false } };

export default function Page() {
  return <ConfirmationScreen />;
}
