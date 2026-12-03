import { Suspense } from 'react';
import type { Metadata } from 'next';
import { showroomCopy } from '@acme/app/copy/showroom';
import { ShowroomRoomScreen } from '@acme/app/showroom/ShowroomRoomScreen';

export const metadata: Metadata = { title: showroomCopy.title };

type Params = { params: Promise<{ slug: string }> };

// Rooms are read in the browser like products, so the route stays prerendered
// and a publish shows on refresh; a slug published later is generated on its
// first request.
export function generateStaticParams() {
  return [{ slug: 'index' }];
}

export default function Page({ params }: Params) {
  return <Suspense><RouteContent params={params} /></Suspense>;
}

async function RouteContent({ params }: Params) {
  const { slug } = await params;
  return <ShowroomRoomScreen key={slug} slug={slug} />;
}
