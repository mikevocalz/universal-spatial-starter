import type { Metadata } from 'next';
import { accountCopy } from '@acme/app/copy/account';
import { AccountScreen } from '@acme/app/screens/roots/AccountScreen';

export const metadata: Metadata = { title: accountCopy.title };

export default function Page() {
  return <AccountScreen />;
}
