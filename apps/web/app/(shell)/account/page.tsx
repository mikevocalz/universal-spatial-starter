import { Suspense } from 'react';
import type { Metadata } from 'next';
import { accountCopy } from '@acme/app/copy/account';
import { AccountEntry } from './AccountEntry';

import { SquareAccountEntryLazy } from './square/SquareAccountEntryLazy';

export const metadata: Metadata = { title: accountCopy.title };

// The screen reads the session and the query string on the client, so it renders inside Suspense (Next cacheComponents).
export default function Page() {
  return (
    <Suspense>
      <AccountEntry />
      <SquareAccountEntryLazy />
    </Suspense>
  );
}
