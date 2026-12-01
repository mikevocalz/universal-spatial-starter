import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { CollectionScreen } from '@acme/app/screens/roots/CollectionScreen';
import { HomeScreen } from '@acme/app/screens/roots/HomeScreen';
import { ProductScreen } from '@acme/app/screens/roots/ProductScreen';
import { StorefrontCopyProvider } from '@acme/app/storefront/storefront-copy';
import { labsEnabled } from '../../../../../../lib/labs';
import { serverStorefrontCopy } from '../../../../../../lib/storefront-server';

// The storefront's designed states on the production components, for review
// and capture (labs only): the home, collection and product screens with the
// read forced to loading, error or missing. Offline is the error state with
// the browser offline; empty, out of stock and the bag's states come from the
// real routes with their requests answered by the capture script
// (tooling/shoot-redesign.mjs).

const SCREENS = ['home', 'collection', 'product'] as const;
const STATES = ['loading', 'error', 'missing'] as const;
type Screen = (typeof SCREENS)[number];
type State = (typeof STATES)[number];

export const metadata: Metadata = { title: 'Storefront states', robots: { index: false } };

export function generateStaticParams() {
  return SCREENS.flatMap((screen) => STATES.map((state) => ({ screen, state })));
}

export default function Page({ params }: { params: Promise<{ screen: string; state: string }> }) {
  return <Suspense fallback={null}><StateRoute params={params} /></Suspense>;
}

async function StateRoute({ params }: { params: Promise<{ screen: string; state: string }> }) {
  const { screen, state } = await params;
  if (!labsEnabled || !SCREENS.includes(screen as Screen) || !STATES.includes(state as State)) notFound();
  const initial = { state: state as State };
  const copy = await serverStorefrontCopy();
  return (
    <StorefrontCopyProvider copy={copy}>
      {screen === 'home' ? <HomeScreen initial={initial} /> : null}
      {screen === 'collection' ? <CollectionScreen handle="soft-forms" initial={initial} /> : null}
      {screen === 'product' ? <ProductScreen handle="arc-sofa" initial={initial} /> : null}
    </StorefrontCopyProvider>
  );
}
