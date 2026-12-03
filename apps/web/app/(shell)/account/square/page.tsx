import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SquareSettings } from './SquareSettings';

export const metadata: Metadata = { title: 'Square merchant connection', robots: { index: false, follow: false } };
export default function Page() {
  return <Suspense><SquareSettings /></Suspense>;
}
