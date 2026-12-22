import { Suspense } from 'react';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import { ProductARPreview, ProductARScreen } from '@acme/app/ar/ProductARScreen';
import { xrPreviewFixture } from '../../../../../lib/xr-preview';

type Params = { params: Promise<{ slug: string }> };

// Static output needs a parameter set (ensureStatic = 'navigation').
export function generateStaticParams() {
  return SEED_PRODUCTS.map((product) => ({ slug: product.slug }));
}

export default function Page({ params }: Params) {
  return <Suspense><RouteContent params={params} /></Suspense>;
}

async function RouteContent({ params }: Params) {
  const { slug } = await params;
  const fixture = xrPreviewFixture(slug, {
    VERCEL_ENV: process.env.VERCEL_ENV,
    ATELIER_DEMO_STORE: process.env.ATELIER_DEMO_STORE,
  });
  if (fixture) return <ProductARPreview key={slug} handle={slug} {...fixture} />;
  return <ProductARScreen key={slug} handle={slug} />;
}

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const seed = SEED_PRODUCTS.find((product) => product.slug === slug);
  return { title: seed ? `XR View · ${seed.title}` : 'XR View' };
}
