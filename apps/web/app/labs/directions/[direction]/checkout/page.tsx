import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { IndexCheckout } from '@acme/app/screens/labs/directions/IndexCheckout';
import { checkoutCopy } from '@acme/app/storefront/copy/checkout';
import { basePath, isDirection } from '../directions';
import { quoteBagAction } from '../bag/actions';

export const metadata: Metadata = { title: checkoutCopy.title };

export default function Page({ params }: { params: Promise<{ direction: string }> }) {
  return <Suspense><RouteContent params={params} /></Suspense>;
}

async function RouteContent({ params }: { params: Promise<{ direction: string }> }) {
  const { direction } = await params;
  if (!isDirection(direction)) notFound();
  return <IndexCheckout base={basePath(direction)} quoteAction={quoteBagAction} />;
}
