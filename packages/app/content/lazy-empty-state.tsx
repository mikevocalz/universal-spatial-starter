'use client';
import { lazy, Suspense } from 'react';
import { LoadingSkeletonBlock } from '@acme/ui/LoadingSkeletonBlock';
import { View } from '@acme/ui/tw';
import type { MotifName } from '@acme/assets/motif';
import type { EmptyStateProps } from '@acme/ui/EmptyState';

// The kit EmptyState enters with Kinetrell (FadeIn, ScaleIn), and Kinetrell's
// web adapter is GSAP; the motif table imports every Plainsawn PNG. A list's
// empty state is not on its first paint, so both load when a screen first
// needs one instead of in the route's first-load JS.
const EmptyState = lazy(() =>
  Promise.all([import('@acme/ui/EmptyState'), import('@acme/assets/motif')]).then(([kit, art]) => ({
    default: ({ motif, ...props }: LazyEmptyStateProps) => <kit.EmptyState {...props} art={motif ? art.motifImage(motif) : undefined} />,
  })),
);

export interface LazyEmptyStateProps extends Omit<EmptyStateProps, 'art'> {
  /** A Plainsawn motif for the art slot, by name (`empty`, `not-found`). */
  motif?: MotifName;
}

/** Reserve the illustration and copy area while the kit and motif load. */
export function LazyEmptyState(props: LazyEmptyStateProps) {
  return (
    <Suspense fallback={
      <View aria-busy className="items-center gap-4 py-6">
        <LoadingSkeletonBlock className="h-20 w-1/3" />
        <LoadingSkeletonBlock shape="line" className="w-1/2" />
      </View>
    }>
      <EmptyState {...props} />
    </Suspense>
  );
}
