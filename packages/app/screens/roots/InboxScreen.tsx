'use client';
import { inboxCopy } from '../../copy/inbox';
import { RootEmptyState } from './RootEmptyState';

export function InboxScreen() {
  return <RootEmptyState id="inbox" copy={inboxCopy} exit="shop" />;
}
