'use client';
import { useEffect } from 'react';
import { analytics } from '@acme/analytics/client';
import { showroomCopy } from '../../copy/showroom';
import { RootEmptyState } from './RootEmptyState';

export function ShowroomScreen() {
  useEffect(() => {
    analytics.capture('showroom_viewed');
  }, []);
  return <RootEmptyState id="showroom" copy={showroomCopy} exit="shop" />;
}
