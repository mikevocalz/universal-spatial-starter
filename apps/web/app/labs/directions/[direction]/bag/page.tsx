import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { IndexBag } from '@acme/app/screens/labs/directions/IndexBag';
import { bagCopy } from '@acme/app/storefront/copy/bag';
import { basePath, isDirection } from '../directions';
import { quoteBagAction } from './actions';

export const metadata: Metadata = { title: bagCopy.heading };

export default function Page({ params }: { params: Promise<{ direction: string }> }) {
  return <Suspense><RouteContent params={params} /></Suspense>;
}

async function RouteContent({ params }: { params: Promise<{ direction: string }> }) {
  const { direction } = await params;
  if (!isDirection(direction)) notFound();
  return <IndexBag base={basePath(direction)} quoteAction={quoteBagAction} />;
}
