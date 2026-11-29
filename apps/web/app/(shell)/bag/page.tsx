import type { Metadata } from 'next';
import { bagCopy } from '@acme/app/storefront/copy/bag';
import { BagScreen } from '@acme/app/screens/roots/BagScreen';

export const metadata: Metadata = { title: bagCopy.heading };

export default function Page() {
  return <BagScreen />;
}
