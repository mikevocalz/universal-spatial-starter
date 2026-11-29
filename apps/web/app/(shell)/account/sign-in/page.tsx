import { Suspense } from 'react';
import type { Metadata } from 'next';
import { signInCopy } from '@acme/app/copy/account';
import { SignInScreen } from '@acme/app/screens/account/SignInScreen';

export const metadata: Metadata = { title: signInCopy.title, robots: { index: false } };

// The screen reads the query string on the client, so it renders inside Suspense (Next cacheComponents).
export default function Page() {
  return (
    <Suspense>
      <SignInScreen />
    </Suspense>
  );
}
