import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LEAD_SLUGS, productBySlug } from '@acme/app/storefront/catalog';
import { DIRECTION_IDS, SCREENS, basePath, isDirection } from '../../directions';

export function generateStaticParams() {
  return DIRECTION_IDS.flatMap((direction) => LEAD_SLUGS.map((slug) => ({ direction, slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ direction: string; slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = productBySlug(slug);
  return product ? { title: product.title, description: product.designNote } : {};
}

export default async function Page({ params }: { params: Promise<{ direction: string; slug: string }> }) {
  const { direction, slug } = await params;
  const product = productBySlug(slug);
  if (!isDirection(direction) || !product) notFound();
  const { Product } = SCREENS[direction];
  return <Product product={product} base={basePath(direction)} />;
}
