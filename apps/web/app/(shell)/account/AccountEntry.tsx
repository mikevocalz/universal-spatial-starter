'use client';
import { lazy } from 'react';
import { useWebLanguage } from '@acme/app/screens/shell/use-web-language';

// The account dashboard has an outer Suspense boundary shared with its staff entry.
const AccountScreen = lazy(() => import('@acme/app/screens/account/AccountScreen').then(m => ({ default: m.AccountScreen })));

export function AccountEntry() {
  const { language } = useWebLanguage();
  return <AccountScreen profilePhoneLanguage={language} />;
}
