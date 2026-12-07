import type { Metadata } from 'next';
import { BusinessModulesProvider } from '@acme/app/business/modules-context';
import { webSiteModel } from '@acme/app/navigation/web-site-model';
import { JournalWebShell, WebShell } from '@acme/app/screens/shell/WebShell';
import { webBusiness } from '../lib/business';
import { labsEnabled } from '../lib/labs';
import { TopLoader } from './(shell)/top-loader';
import './globals.css';

/** Public storefront chrome; the native sibling keeps its own navigation. */
export const storefrontMetadata: Metadata = {
  title: { absolute: 'ATELIER | Furniture & Interiors', template: '%s | ATELIER' },
  description: 'Furniture, materials and rooms from ATELIER Studio.',
};

const context = { journal: process.env.ATELIER_JOURNAL_READ === '1', app: 'web' as const, flags: { labs: labsEnabled }, modules: webBusiness.modules };
const model = webSiteModel({ ...context, session: null });
const signedInModel = webSiteModel({ ...context, session: { roles: [] } });

export function StorefrontShellLayout({ children, journal = false }: Readonly<{ children: React.ReactNode; journal?: boolean }>) {
  const Shell = journal ? JournalWebShell : WebShell;
  return (
    <>
      <TopLoader />
      <BusinessModulesProvider modules={webBusiness.modules} industry={webBusiness.industry}>
        <Shell model={model} signedInModel={signedInModel}>{children}</Shell>
      </BusinessModulesProvider>
    </>
  );
}
