import type { Metadata } from 'next';
import { ordersCopy } from '@acme/app/storefront/copy/orders';
import { WebOrdersScreen } from '@acme/app/screens/commerce/WebOrdersScreen';

export const metadata: Metadata = { title: ordersCopy.returnsTitle, robots: { index: false } };

export default function Page() {
  return <WebOrdersScreen mode="returns" />;
}
