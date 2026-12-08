import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JournalIndex } from '../../../components/journal/JournalRead';
import { journalIndex, journalReadEnabled } from '../../../lib/journal';

export const metadata: Metadata = {
  title: 'Atelier Journal',
  description: 'Stories on materials, spaces, and the art of living with design.',
  alternates:{ canonical:'/blog' },
};

export default async function Page() {
  if (!journalReadEnabled()) notFound();
  return <JournalIndex stories={await journalIndex()} />;
}
