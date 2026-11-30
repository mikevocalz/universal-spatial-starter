import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LEAD_SLUGS, productBySlug } from '@acme/app/storefront/catalog';
import { IndexProduct } from '@acme/app/screens/labs/directions/IndexProduct';
import { DIRECTION_IDS, basePath, isDirection } from '../../directions';

export function generateStaticParams() {
  return DIRECTION_IDS.flatMap((direction) => LEAD_SLUGS.map((slug) => ({ direction, slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ direction: string; slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = productBySlug(slug);
  return product ? { title: product.title, description: product.designNote } : {};
}

export default function Page({ params }: { params: Promise<{ direction: string; slug: string }> }) {
  return <Suspense><RouteContent params={params} /></Suspense>;
}

async function RouteContent({ params }: { params: Promise<{ direction: string; slug: string }> }) {
  const { direction, slug } = await params;
  const product = productBySlug(slug);
  if (!isDirection(direction) || !product) notFound();
  return <IndexProduct product={product} base={basePath(direction)} />;
}
