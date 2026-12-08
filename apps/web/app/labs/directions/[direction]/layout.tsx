import { View as DomView } from '@acme/ui/html/elements';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { labsEnabled } from '../../../../lib/labs';
import { DIRECTION_IDS, isDirection, roleMapOf } from './directions';
import '../../storefront.css';
import '@acme/theme/role-maps.css';

export const ensureStatic = 'navigation';

export function generateStaticParams() {
  return DIRECTION_IDS.map((direction) => ({ direction }));
}

export async function generateMetadata({ params }: { params: Promise<{ direction: string }> }): Promise<Metadata> {
  const { direction } = await params;
  return isDirection(direction) ? { title: direction === 'index' ? 'Direction Index' : `Role map ${direction}`, robots: { index: false } } : {};
}

/** The labs gate for the direction renders; a role-map route scopes that map's colour roles over the page. */
export default async function DirectionLayout({ children, params }: { children: React.ReactNode; params: Promise<{ direction: string }> }) {
  const { direction } = await params;
  if (!labsEnabled || !isDirection(direction)) notFound();
  return (
    <DomView data-role-map={roleMapOf(direction)} className="min-h-screen bg-bg font-sans">
      {children}
    </DomView>
  );
}
