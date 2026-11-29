'use client';
import { accountCopy } from '../../copy/account';
import { RootEmptyState } from './RootEmptyState';

export function AccountScreen() {
  return <RootEmptyState id="account" copy={accountCopy} exit="bag" />;
}
