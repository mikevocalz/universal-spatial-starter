import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import type { Metadata } from 'next';
import { accountCopy } from '@acme/app/copy/account';
import { AccountScreen } from '@acme/app/screens/account/AccountScreen';

// Most sessions never see this card: it renders only for organization owners,
// below the fold. The Square settings chain (dialog, sheet and scope UI) is
// heavy enough that it must not join the account tab's first load.
const SquareAccountEntry = dynamic(() => import('./square/SquareSettings').then((m) => m.SquareAccountEntry));

export const metadata: Metadata = { title: accountCopy.title };

// The screen reads the session and the query string on the client, so it renders inside Suspense (Next cacheComponents).
export default function Page() {
  return (
    <Suspense>
      <AccountScreen />
      <SquareAccountEntry />
    </Suspense>
  );
}
