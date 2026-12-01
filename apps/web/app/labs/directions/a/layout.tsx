import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SampleBookFrame } from '@acme/app/screens/labs/directions/a/parts.web';
import { labsEnabled } from '../../../../lib/labs';
import { anybody, plexMono } from './fonts';
import './sample-book.css';

export const metadata: Metadata = { title: 'Direction A, Sample book', robots: { index: false } };

/**
 * Direction A behind the labs flag, the same gate as /labs/directions/[direction]
 * (lib/labs.ts: on in development, `ATELIER_LABS=1` for a production build).
 * `data-direction="a"` scopes the theme variant from @acme/theme/directions/a.css.
 */
export default function SampleBookLayout({ children }: { children: React.ReactNode }) {
  if (!labsEnabled) notFound();
  return (
    <div data-direction="a" className={`${anybody.variable} ${plexMono.variable} min-h-dvh bg-bg font-sans text-text`}>
      <SampleBookFrame>{children}</SampleBookFrame>
    </div>
  );
}
