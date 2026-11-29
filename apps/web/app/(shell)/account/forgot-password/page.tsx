import { Suspense } from 'react';
import type { Metadata } from 'next';
import { forgotPasswordCopy } from '@acme/app/copy/account';
import { ForgotPasswordScreen } from '@acme/app/screens/account/ForgotPasswordScreen';

export const metadata: Metadata = { title: forgotPasswordCopy.title, robots: { index: false } };

// The screen reads the query string on the client, so it renders inside Suspense (Next cacheComponents).
export default function Page() {
  return (
    <Suspense>
      <ForgotPasswordScreen />
    </Suspense>
  );
}
