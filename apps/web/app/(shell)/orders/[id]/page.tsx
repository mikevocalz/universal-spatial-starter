import type { Metadata } from 'next';
import { Suspense } from 'react';
import { P } from '@acme/ui/tw';
import { WebOrdersScreen } from '@acme/app/screens/commerce/WebOrdersScreen';
import { ordersCopy } from '@acme/app/storefront/copy/orders';

// Static shell only: a real order is fetched in the browser with its owner's session.
export function generateStaticParams() {
  return [{ id: '0' }];
}

export const metadata: Metadata = { title: ordersCopy.detailTitle, robots: { index: false, follow: false } };

type Params = { params: Promise<{ id: string }> };

export default function Page({ params }: Params) {
  return <Suspense fallback={<P role="status" className="px-4 py-8 text-text-muted">{ordersCopy.loading}</P>}><OrderRoute params={params} /></Suspense>;
}

async function OrderRoute({ params }: Params) {
  const { id } = await params;
  return <WebOrdersScreen key={id} mode="detail" orderId={id} />;
}
