'use client';
import { lazy, Suspense } from 'react';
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

/** The kit EmptyState, loaded on first use. Nothing renders while its module loads. */
export function LazyEmptyState(props: LazyEmptyStateProps) {
  return (
    <Suspense fallback={null}>
      <EmptyState {...props} />
    </Suspense>
  );
}
