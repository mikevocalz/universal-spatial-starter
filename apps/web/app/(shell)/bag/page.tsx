import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BagScreen } from '@acme/app/screens/roots/BagScreen';
import { BookSkeleton } from '@acme/app/storefront/book/parts';
import { StorefrontCopyProvider } from '@acme/app/storefront/storefront-copy';
import { serverStorefrontCopy } from '../../../lib/storefront-server';

export async function generateMetadata(): Promise<Metadata> {
  const copy = await serverStorefrontCopy();
  return copy ? { title: copy.bag.heading } : {};
}

export default function Page() {
  return <Suspense fallback={<BookSkeleton variant="bag" />}><BagRoute /></Suspense>;
}

async function BagRoute() {
  return <StorefrontCopyProvider copy={await serverStorefrontCopy()}><BagScreen /></StorefrontCopyProvider>;
}
