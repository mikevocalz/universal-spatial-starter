'use client';
// Renders the first-visit consent prompt into the dock WebShell leaves
// between the page and the tab bar. It ships in the analytics runtime chunk
// (analytics-runtime.tsx), which loads after hydration, so the shell's
// first-load JS carries only the empty dock element. Native docks
// ConsentSlot in NativeShell instead. The dock id and the privacy path are
// literals so this chunk shares no module with the shell; both are pinned by
// packages/app/screens/consent/consent-dock.test.ts.
import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { useConsentPromptVisible } from '@acme/analytics/client';
import { ConsentPrompt, PRIVACY_PATH } from './consent-prompt';

export const CONSENT_DOCK_ID = 'consent-dock';

const noSubscription = () => () => undefined;
// Read on every render, so a remounted shell (or a route without one: labs
// directions, not-found) is picked up on the next navigation.
const findDock = () => document.getElementById(CONSENT_DOCK_ID);
const noDock = () => null;

export function ConsentDocked() {
  const visible = useConsentPromptVisible();
  const pathname = usePathname();
  const dock = useSyncExternalStore(noSubscription, findDock, noDock);
  // The Analytics and privacy screen asks the same question in full.
  if (!visible || !dock || pathname === PRIVACY_PATH) return null;
  return createPortal(<ConsentPrompt />, dock);
}
