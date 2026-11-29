import type { Metadata } from 'next';
import { notificationsCopy } from '@acme/app/copy/notifications';
import { NotificationsScreen } from '@acme/app/screens/roots/NotificationsScreen';

export const metadata: Metadata = { title: notificationsCopy.title };

export default function Page() {
  return <NotificationsScreen />;
}
