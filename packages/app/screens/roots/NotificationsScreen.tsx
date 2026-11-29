'use client';
import { notificationsCopy } from '../../copy/notifications';
import { RootEmptyState } from './RootEmptyState';

export function NotificationsScreen() {
  return <RootEmptyState id="notifications" copy={notificationsCopy} exit="shop" />;
}
