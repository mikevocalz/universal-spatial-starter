import { View as DomView } from '@acme/ui/html/elements';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { labsEnabled } from '../../../../lib/labs';
import { DIRECTION_IDS, isDirection } from './directions';
import '../../storefront.css';

export function generateStaticParams() {
  return DIRECTION_IDS.map((direction) => ({ direction }));
}

export async function generateMetadata({ params }: { params: Promise<{ direction: string }> }): Promise<Metadata> {
  const { direction } = await params;
  return isDirection(direction) ? { title: 'Direction Index', robots: { index: false } } : {};
}

/** The labs gate for the direction renders; tokens and fonts are the app's own. */
export default async function DirectionLayout({ children, params }: { children: React.ReactNode; params: Promise<{ direction: string }> }) {
  const { direction } = await params;
  if (!labsEnabled || !isDirection(direction)) notFound();
  return (
    <DomView className="min-h-screen bg-bg font-sans">
      {children}
    </DomView>
  );
}
