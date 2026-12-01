import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RoomRoute } from './room-route';

export const metadata: Metadata = { title: 'Room project', robots: { index: false } };

// Rooms are private and read in the browser as the signed-in person; one
// prerendered shell serves every id.
export function generateStaticParams() {
  return [{ id: 'new' }];
}

type Params = { params: Promise<{ id: string }> };

// Both params and RoomRoute's useSearchParams run under the shell boundary.
export default function Page({ params }: Params) {
  return <Suspense><RoomContent params={params} /></Suspense>;
}

async function RoomContent({ params }: Params) {
  const { id } = await params;
  return <RoomRoute id={id} />;
}
