import { Suspense } from 'react';
import type { Metadata } from 'next';
import { resetPasswordCopy } from '@acme/app/copy/account';
import { ResetPasswordScreen } from '@acme/app/screens/account/ResetPasswordScreen';

export const metadata: Metadata = { title: resetPasswordCopy.title, robots: { index: false } };

// The screen reads the query string on the client, so it renders inside Suspense (Next cacheComponents).
export default function Page() {
  return (
    <Suspense>
      <ResetPasswordScreen />
    </Suspense>
  );
}
