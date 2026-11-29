import { Suspense } from 'react';
import type { Metadata } from 'next';
import { signUpCopy } from '@acme/app/copy/account';
import { SignUpScreen } from '@acme/app/screens/account/SignUpScreen';

export const metadata: Metadata = { title: signUpCopy.title, robots: { index: false } };

// The screen reads the query string on the client, so it renders inside Suspense (Next cacheComponents).
export default function Page() {
  return (
    <Suspense>
      <SignUpScreen />
    </Suspense>
  );
}
