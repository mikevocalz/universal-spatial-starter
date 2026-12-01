import { Suspense } from 'react';
import type { Metadata } from 'next';
import { callCopy } from '@acme/app/copy/consultations';
import { CallScreen } from '@acme/app/screens/inbox/CallScreen';

type Params = { params: Promise<{ id: string }> };

// The root layout requires static output (ensureStatic = 'navigation'), which
// needs at least one parameter set. Payload ids start at 1, so id 0 is a
// shell that only ever shows "not available"; real ids are generated on their
// first request. The page holds no private data: the screen reads the thread
// in the browser with the session, and the server checks participants.
export function generateStaticParams() {
  return [{ id: '0' }];
}

export const metadata: Metadata = { title: callCopy.title, robots: { index: false, follow: false } };

export default function Page({ params }: Params) {
  return <Suspense><RouteContent params={params} /></Suspense>;
}

async function RouteContent({ params }: Params) {
  const { id } = await params;
  return <CallScreen key={id} id={id} />;
}
