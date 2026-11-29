import type { Metadata } from 'next';
import { inboxCopy } from '@acme/app/copy/inbox';
import { InboxScreen } from '@acme/app/screens/roots/InboxScreen';

export const metadata: Metadata = { title: inboxCopy.title };

export default function Page() {
  return <InboxScreen />;
}
