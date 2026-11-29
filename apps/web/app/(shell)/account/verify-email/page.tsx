import { Suspense } from 'react';
import type { Metadata } from 'next';
import { verifyEmailCopy } from '@acme/app/copy/account';
import { VerifyEmailScreen } from '@acme/app/screens/account/VerifyEmailScreen';

export const metadata: Metadata = { title: verifyEmailCopy.title, robots: { index: false } };

// The screen reads the query string on the client, so it renders inside Suspense (Next cacheComponents).
export default function Page() {
  return (
    <Suspense>
      <VerifyEmailScreen />
    </Suspense>
  );
}
