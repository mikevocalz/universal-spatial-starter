import { Suspense } from 'react';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import { ProductARScreen } from '@acme/app/ar/ProductARScreen';

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ variant?: string; material?: string }> };

// Static output needs a parameter set (ensureStatic = 'navigation'); the
// product and its model are read in the browser, as on the product page.
export function generateStaticParams() {
  return SEED_PRODUCTS.map((product) => ({ slug: product.slug }));
}

export default function Page({ params, searchParams }: Params) {
  return <Suspense><RouteContent params={params} searchParams={searchParams} /></Suspense>;
}

async function RouteContent({ params, searchParams }: Params) {
  const query = await searchParams;
  const requested = typeof query.variant === 'string' ? query.variant : typeof query.material === 'string' ? query.material : undefined;
  const { slug } = await params;
  return <ProductARScreen material={requested} key={slug} handle={slug} />;
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const seed = SEED_PRODUCTS.find((product) => product.slug === slug);
  return { title: seed ? `XR View · ${seed.title}` : 'XR View' };
}
