'use client';
import { Suspense, lazy } from 'react';
import { useConsentPromptVisible } from '@acme/analytics/client';

// NATIVE. Docked by NativeShell under the navigator. It renders nothing
// until the analytics runtime has read stored consent and found no answer.
// Web docks its own plain-DOM prompt (apps/web/app/consent-docked.tsx), which
// keeps it out of first-load JS.
const ConsentPrompt = lazy(() => import('./ConsentPrompt'));

/**
 * Where the shell docks the first-visit consent prompt. `hidden` on the
 * Analytics and privacy screen, which asks the same question in full.
 */
export function ConsentSlot({ hidden }: { hidden?: boolean }) {
  return useConsentPromptVisible() && !hidden ? (
    <Suspense fallback={null}>
      <ConsentPrompt />
    </Suspense>
  ) : null;
}
