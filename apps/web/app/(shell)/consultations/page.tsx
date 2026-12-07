import type { Metadata } from 'next';
import { consultationsCopy } from '@acme/app/copy/consultations';
import { LocalizedConsultations } from './LocalizedConsultations';

export const metadata: Metadata = { title: consultationsCopy.book, robots: { index: false, follow: false } };

export default function Page() {
  return <LocalizedConsultations />;
}
