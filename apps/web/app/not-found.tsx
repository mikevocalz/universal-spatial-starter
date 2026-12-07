import type { Metadata } from 'next';
import { notFoundCopy } from '@acme/app/copy/not-found';
import { webSiteModel } from '@acme/app/navigation/web-site-model';
import { webBusiness } from '../lib/business';
import { labsEnabled } from '../lib/labs';
import NotFoundView from './not-found-view';
import './globals.css';

export const metadata: Metadata = { title: notFoundCopy.title, robots: { index: false } };

const context = { journal: process.env.ATELIER_JOURNAL_READ === '1', app: 'web' as const, flags: { labs: labsEnabled }, modules: webBusiness.modules };

// An unknown address answers 404 inside the storefront chrome (masthead,
// footer, skip link) with a way back, rather than redirecting to Home.
export default function NotFound() {
  return <NotFoundView model={webSiteModel({ ...context, session: null })} signedInModel={webSiteModel({ ...context, session: { roles: [] } })} />;
}
