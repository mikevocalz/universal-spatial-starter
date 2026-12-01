'use client';
import { View } from '@acme/ui/tw';
import { lazy, Suspense } from 'react';

// Loaded after the route's first JS, like the membership screens
// (account/membership/lazy-screens.tsx): the entitlements store and the bento
// readers would otherwise go over the median route budget (docs/perf/budgets.json).
const StudioPlusScreen = lazy(() => import('@acme/app/screens/membership/StudioPlusScreen').then((m) => ({ default: m.StudioPlusScreen })));

export function LazyStudioPlusScreen() {
  return (
    <Suspense fallback={<View className="min-h-[55svh] flex-1 bg-bg" aria-busy />}>
      <StudioPlusScreen />
    </Suspense>
  );
}
