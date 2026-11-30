import type { Metadata } from 'next';
import { membershipEntryCopy } from '@acme/app/copy/membership-entry';
import { LazyMembershipScreen } from './lazy-screens';

export const metadata: Metadata = { title: membershipEntryCopy.title };

export default function Page() {
  return <LazyMembershipScreen />;
}
