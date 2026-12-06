import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CollectionScreen } from '@acme/app/screens/commerce/CollectionScreen';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return [{ slug: 'soft-forms' }];
}

export default function Page({ params }: Props) {
  return <Suspense><Collection params={params} /></Suspense>;
}

async function Collection({ params }: Props) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  return <CollectionScreen slug={slug} />;
}
