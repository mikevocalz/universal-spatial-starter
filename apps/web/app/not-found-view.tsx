'use client';
// Next bundles the root not-found boundary into every route's first-load JS,
// labs routes included, so this holds only a lazy import, as error.tsx does:
// the shell and the screen (the kit EmptyState, its motion and the motif)
// load once an address has missed.
'use no memo';
import { lazy, Suspense } from 'react';
import type { WebSiteModel } from '@acme/app/navigation/web-site-model';

const NotFoundPage = lazy(() => import('./not-found-page'));

export default function NotFoundView(props: { model: WebSiteModel; signedInModel: WebSiteModel }) {
  return (
    <Suspense fallback={null}>
      <NotFoundPage {...props} />
    </Suspense>
  );
}
