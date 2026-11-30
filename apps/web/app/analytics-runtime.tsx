'use client';
import { useEffect } from 'react';
import { Root, start } from '@acme/analytics/client/runtime';
import { ConsentDocked } from './consent-docked';

/** Loaded by AnalyticsHost after hydration: reads stored consent, reports page views, docks the prompt. */
export function AnalyticsRuntime() {
  useEffect(() => void start(), []);
  return (
    <>
      <Root />
      <ConsentDocked />
    </>
  );
}
