import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RoomRoute } from './room-route';

export const metadata: Metadata = { title: 'Room project', robots: { index: false } };

// Rooms are private and read in the browser as the signed-in person; one
// prerendered shell serves every id.
export function generateStaticParams() {
  return [{ id: 'new' }];
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // useSearchParams reads the query in the browser, under a Suspense boundary.
  return (
    <Suspense>
      <RoomRoute id={id} />
    </Suspense>
  );
}
