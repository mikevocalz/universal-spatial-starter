import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { directions } from '@acme/theme';
import { labsEnabled } from '../../../../lib/labs';
import { DIRECTION_IDS, SCREENS, isDirection } from './directions';

export function generateStaticParams() {
  return DIRECTION_IDS.map((direction) => ({ direction }));
}

export async function generateMetadata({ params }: { params: Promise<{ direction: string }> }): Promise<Metadata> {
  const { direction } = await params;
  return isDirection(direction) ? { title: `Direction ${directions[direction].name}`, robots: { index: false } } : {};
}

/** Scopes the direction's `dir-*` tokens and its font variables to these routes. */
export default async function DirectionLayout({ children, params }: { children: React.ReactNode; params: Promise<{ direction: string }> }) {
  const { direction } = await params;
  if (!labsEnabled || !isDirection(direction)) notFound();
  return (
    <div data-direction={direction} className={`${SCREENS[direction].fonts} min-h-screen bg-dir-ground font-dir-body`}>
      {children}
    </div>
  );
}
