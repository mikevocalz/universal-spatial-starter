'use client';
import type { WebSiteModel } from '@acme/app/navigation/web-site-model';
import { NotFoundScreen } from '@acme/app/screens/NotFoundScreen';
import { WebShell } from '@acme/app/screens/shell/WebShell';

export type NotFoundPageProps = { inShell: true } | { inShell?: false; model: WebSiteModel; signedInModel: WebSiteModel };

/** The 404 in the storefront shell; loaded by not-found-view.tsx only when an address misses. */
export default function NotFoundPage(props: NotFoundPageProps) {
  if (props.inShell) return <NotFoundScreen />;
  return (
    <WebShell model={props.model} signedInModel={props.signedInModel}>
      <NotFoundScreen />
    </WebShell>
  );
}
