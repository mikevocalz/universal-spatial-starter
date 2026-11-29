import type { Metadata } from 'next';
import { membershipEntryCopy } from '@acme/app/copy/membership-entry';
import { LazyMembershipPlansScreen } from '../lazy-screens';

export const metadata: Metadata = { title: membershipEntryCopy.planName };

export default function Page() {
  return <LazyMembershipPlansScreen />;
}
