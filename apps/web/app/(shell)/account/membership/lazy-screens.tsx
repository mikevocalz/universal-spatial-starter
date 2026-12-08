'use client';
import { LoadingSkeletonBlock } from '@acme/ui/LoadingSkeletonBlock';
import { View } from '@acme/ui/tw';
import { accountCopy } from '@acme/app/copy/account';
import { lazy, Suspense } from 'react';

/**
 * The membership screens load after the route's first JS. Their copy, store,
 * zustand and screen code would otherwise put both routes about 8 kB gzip over
 * the median route budget (docs/perf/budgets.json). The pages are prerendered,
 * so the HTML is complete on first load and hydrates when the chunk arrives;
 * the loading frame below only shows on a client-side navigation, before the
 * screen starts checking the membership anyway.
 */
const MembershipScreen = lazy(() => import('@acme/app/screens/membership/MembershipScreen').then((m) => ({ default: m.MembershipScreen })));
const MembershipPlansScreen = lazy(() =>
  import('@acme/app/screens/membership/MembershipPlansScreen').then((m) => ({ default: m.MembershipPlansScreen })),
);

const frame = (
  <View role="status" aria-label={accountCopy.loading} aria-busy className="w-full max-w-content-wide gap-6 self-center px-4 pb-24 pt-8 md:px-10">
    <LoadingSkeletonBlock shape="line" className="h-10 w-1/3" />
    <LoadingSkeletonBlock className="h-36 w-full max-w-content-measure" />
  </View>
);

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
