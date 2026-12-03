import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { LEAD_PRODUCTS } from '@acme/app/storefront/catalog';
import { IndexHome } from '@acme/app/screens/labs/directions/IndexHome';
import { IndexEditorial } from '@acme/app/screens/labs/directions/IndexEditorial';
import { basePath, isDirection } from './directions';

export default function Page({ params }: { params: Promise<{ direction: string }> }) {
  return <Suspense><RouteContent params={params} /></Suspense>;
}

async function RouteContent({ params }: { params: Promise<{ direction: string }> }) {
  const { direction } = await params;
  if (!isDirection(direction)) notFound();
  // The six lead rows go down as props; the seed they come from stays on the server.
  const base = basePath(direction);
  return <IndexHome base={base} products={LEAD_PRODUCTS} editorial={<IndexEditorial base={base} />} />;
}
