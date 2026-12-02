'use client';
import type { WebSiteModel } from '@acme/app/navigation/web-site-model';
import { NotFoundScreen } from '@acme/app/screens/NotFoundScreen';
import { WebShell } from '@acme/app/screens/shell/WebShell';

/** The 404 in the storefront shell; loaded by not-found-view.tsx only when an address misses. */
export default function NotFoundPage({ model, signedInModel }: { model: WebSiteModel; signedInModel: WebSiteModel }) {
  return (
    <WebShell model={model} signedInModel={signedInModel}>
      <NotFoundScreen />
    </WebShell>
  );
}
