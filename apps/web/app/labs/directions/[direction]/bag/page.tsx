import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { bagCopy } from '@acme/app/storefront/copy';
import { SCREENS, basePath, isDirection } from '../directions';
import { quoteBagAction } from './actions';

export const metadata: Metadata = { title: bagCopy.heading };

export default async function Page({ params }: { params: Promise<{ direction: string }> }) {
  const { direction } = await params;
  if (!isDirection(direction)) notFound();
  const { Bag } = SCREENS[direction];
  return <Bag base={basePath(direction)} quoteAction={quoteBagAction} />;
}
