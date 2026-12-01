'use client';
import { lazy, Suspense } from 'react';

// The progress bar only shows on a navigation, so its code (nextjs-toploader
// and nprogress, about 8 kB gzip) loads beside the page instead of inside the
// shell chunk every route waits for.
const NextTopLoader = lazy(() => import('nextjs-toploader'));

export function TopLoader() {
  return (
    <Suspense fallback={null}>
      <NextTopLoader color="var(--color-accent)" height={3} showSpinner={false} />
    </Suspense>
  );
}
