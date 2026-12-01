import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { sampleBookCollection } from '@acme/app/storefront/copy/sample-book';
import { SampleBookCollection } from '@acme/app/screens/labs/directions/a/SampleBookCollection.web';
import { COLLECTIONS, collectionHandles, pieces } from '../../catalog';

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return COLLECTIONS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const found = COLLECTIONS.find((c) => c.slug === slug);
  return found ? { title: found.name } : {};
}

export default function Page({ params }: Params) {
  return <Suspense><CollectionRoute params={params} /></Suspense>;
}

async function CollectionRoute({ params }: Params) {
  const { slug } = await params;
  const found = collectionHandles(slug);
  if (!found) notFound();
  const notes: Record<string, { note: string; roomAlt: string }> = sampleBookCollection.notes;
  const note = notes[slug];
  // Pieces with room photography lead, so the B2 bento opens on a room.
  const all = await pieces(found.handles);
  const ordered = [...all.filter((p) => p.room), ...all.filter((p) => !p.room)];
  return (
    <SampleBookCollection
      view={{ name: found.name, slug, note: note?.note ?? '', noteAlt: note?.roomAlt ?? ordered[0]?.room?.alt ?? found.name, pieces: ordered }}
    />
  );
}
