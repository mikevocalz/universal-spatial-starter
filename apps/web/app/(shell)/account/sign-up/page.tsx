import { Suspense } from 'react';
import type { Metadata } from 'next';
import { signUpCopy } from '@acme/app/copy/account';
import { LocalizedSignUp } from './LocalizedSignUp';

export const metadata: Metadata = { title: signUpCopy.title, robots: { index: false } };

// The screen reads the query string on the client, so it renders inside Suspense (Next cacheComponents).
export default function Page() {
  return (
    <Suspense>
      <LocalizedSignUp />
    </Suspense>
  );
}
