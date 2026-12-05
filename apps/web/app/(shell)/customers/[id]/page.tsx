import { Suspense } from 'react';
import type { Metadata } from 'next';
import { crmCopy } from '@acme/app/copy/crm';
import { CustomerScreen } from '@acme/app/screens/crm/CustomerScreen';

type Params = { params: Promise<{ id: string }> };

// The root layout requires static output, which needs one parameter set.
// Payload ids start at 1, so id 0 is a shell that only ever shows "not
// available"; the screen reads the record in the browser with the session,
// and the server checks the staff member's scope.
export function generateStaticParams() {
  return [{ id: '0' }];
}

export const metadata: Metadata = { title: crmCopy.detailTitle, robots: { index: false, follow: false } };

export default function Page({ params }: Params) {
  return <Suspense><RouteContent params={params} /></Suspense>;
}

async function RouteContent({ params }: Params) {
  const { id } = await params;
  return <CustomerScreen key={id} id={id} />;
}
