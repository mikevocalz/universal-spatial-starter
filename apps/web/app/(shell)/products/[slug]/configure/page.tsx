import { Suspense } from 'react';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import { configuratorCopy } from '@acme/app/copy/configurator';
import { ConfiguratorScreen } from '@acme/app/configurator/ConfiguratorScreen';

type Params = { params: Promise<{ slug: string }> };

// Static output needs a parameter set (ensureStatic = 'navigation'); the
// product and its model are read in the browser, as on the product page.
export function generateStaticParams() {
  return SEED_PRODUCTS.map((product) => ({ slug: product.slug }));
}

export default function Page({ params }: Params) {
  return <Suspense><RouteContent params={params} /></Suspense>;
}

async function RouteContent({ params }: Params) {
  const { slug } = await params;
  return <ConfiguratorScreen key={slug} handle={slug} />;
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const seed = SEED_PRODUCTS.find((product) => product.slug === slug);
  return { title: seed ? configuratorCopy.heading(seed.title) : configuratorCopy.title };
}
