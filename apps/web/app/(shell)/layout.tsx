import type { Metadata } from 'next';
import NextTopLoader from 'nextjs-toploader';
import { webSiteModel } from '@acme/app/navigation/web-site-model';
import { WebShell } from '@acme/app/screens/shell/WebShell';
import { labsEnabled } from '../../lib/labs';
import '../globals.css';

/** Public storefront chrome; the native sibling keeps its own navigation. */
export const metadata: Metadata = {
  title: { absolute: 'ATELIER | Furniture & Interiors', template: '%s | ATELIER' },
  description: 'Furniture, materials and rooms from ATELIER Studio.',
};

const context = { app: 'web' as const, flags: { labs: labsEnabled } };
const model = webSiteModel({ ...context, session: null });
const signedInModel = webSiteModel({ ...context, session: { roles: [] } });

export default function ShellLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <NextTopLoader color="var(--color-accent)" height={3} showSpinner={false} />
      <WebShell model={model} signedInModel={signedInModel}>{children}</WebShell>
    </>
  );
}
