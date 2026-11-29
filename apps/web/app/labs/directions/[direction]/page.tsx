import { notFound } from 'next/navigation';
import { LEAD_PRODUCTS } from '@acme/app/storefront/catalog';
import { IndexHome } from '@acme/app/screens/labs/directions/IndexHome';
import { basePath, isDirection } from './directions';

export default async function Page({ params }: { params: Promise<{ direction: string }> }) {
  const { direction } = await params;
  if (!isDirection(direction)) notFound();
  // The six lead rows go down as props; the seed they come from stays on the server.
  return <IndexHome base={basePath(direction)} products={LEAD_PRODUCTS} />;
}
