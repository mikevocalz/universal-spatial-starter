import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import { SampleBookProduct, type ClothAnswers } from '@acme/app/screens/labs/directions/a/SampleBookProduct.web';
import { isProductHandle } from '../../../../../../lib/revalidate.ts';
import { SEED_HANDLES, clothPages, piece } from '../../catalog';

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return SEED_HANDLES.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const seed = SEED_PRODUCTS.find((p) => p.slug === slug);
  return seed ? { title: seed.title, description: seed.designNote } : {};
}

export default function Page({ params }: Params) {
  return <Suspense><ProductRoute params={params} /></Suspense>;
}

async function ProductRoute({ params }: Params) {
  const { slug } = await params;
  const read = isProductHandle(slug) ? await piece(slug) : null;
  if (!read) notFound();
  const answers: ClothAnswers = Object.fromEntries((await clothPages()).map((p) => [p.material.id, { handle: p.answer.handle, title: p.answer.title }]));
  return <SampleBookProduct key={slug} card={read.card} detail={read.detail} answers={answers} />;
}
