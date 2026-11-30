import type { Metadata } from 'next';
import { privacyCopy } from '@acme/app/copy/privacy';
import { PrivacyScreen } from '@acme/app/screens/account/PrivacyScreen';

export const metadata: Metadata = { title: privacyCopy.title };

export default function Page() {
  return <PrivacyScreen />;
}
