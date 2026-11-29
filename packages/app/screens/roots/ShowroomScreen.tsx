'use client';
import { showroomCopy } from '../../copy/showroom';
import { RootEmptyState } from './RootEmptyState';

export function ShowroomScreen() {
  return <RootEmptyState id="showroom" copy={showroomCopy} exit="shop" />;
}
