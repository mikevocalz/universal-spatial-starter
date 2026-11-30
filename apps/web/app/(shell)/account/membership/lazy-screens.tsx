'use client';
import { View } from '@acme/ui/tw';
import { lazy, Suspense } from 'react';

/**
 * The membership screens load after the route's first JS. Their copy, store,
 * zustand and screen code would otherwise put both routes about 8 kB gzip over
 * the median route budget (docs/perf/budgets.json). The pages are prerendered,
 * so the HTML is complete on first load and hydrates when the chunk arrives;
 * the empty frame below only shows on a client-side navigation, before the
 * screen starts checking the membership anyway.
 */
const MembershipScreen = lazy(() => import('@acme/app/screens/membership/MembershipScreen').then((m) => ({ default: m.MembershipScreen })));
const MembershipPlansScreen = lazy(() =>
  import('@acme/app/screens/membership/MembershipPlansScreen').then((m) => ({ default: m.MembershipPlansScreen })),
);

const frame = <View className="min-h-[55svh] flex-1 bg-bg" aria-busy />;

export function LazyMembershipScreen() {
  return (
    <Suspense fallback={frame}>
      <MembershipScreen />
    </Suspense>
  );
}

export function LazyMembershipPlansScreen() {
  return (
    <Suspense fallback={frame}>
      <MembershipPlansScreen />
    </Suspense>
  );
}
