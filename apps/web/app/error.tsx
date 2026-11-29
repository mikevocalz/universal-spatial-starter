'use client';
// Next puts this boundary in every route's first-load JS, so it holds only a
// lazy import: the recovery screen and the reporter load once a segment has
// actually thrown. If that chunk cannot load (offline), the lazy import
// throws to Next's built-in global error page, which reports it through
// window.reportError (see docs/observability/sentry.md).
'use no memo';
import { lazy, Suspense } from 'react';

const RecoveryView = lazy(() => import('./recovery-view'));

/** Shown in place of a route segment that threw; `reset` re-renders the segment. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Suspense fallback={null}>
      <RecoveryView error={error} reset={reset} boundary="route" />
    </Suspense>
  );
}
