import type { Metadata } from 'next';
import { OrdersScreen } from '@acme/app/screens/commerce/OrdersScreen';
import { ordersCopy } from '@acme/app/storefront/copy/orders';

// Static shell only: a real order is fetched in the browser with its owner's session.
export function generateStaticParams() {
  return [{ id: '0' }];
}

export const metadata: Metadata = { title: ordersCopy.detailTitle, robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrdersScreen key={id} mode="detail" orderId={id} />;
}
