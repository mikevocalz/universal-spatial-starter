import type { Metadata } from 'next';
import { ordersCopy } from '@acme/app/storefront/copy/orders';
import { OrdersScreen } from '@acme/app/screens/commerce/OrdersScreen';

export const metadata: Metadata = { title: ordersCopy.ordersTitle, robots: { index: false } };

export default function Page() {
  return <OrdersScreen mode="orders" />;
}
