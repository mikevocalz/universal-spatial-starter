import type { Metadata } from 'next';
import { consultationsCopy } from '@acme/app/copy/consultations';
import { ConsultationsScreen } from '@acme/app/screens/inbox/ConsultationsScreen';

export const metadata: Metadata = { title: consultationsCopy.book, robots: { index: false, follow: false } };

export default function Page() {
  return <ConsultationsScreen storefrontTitle={consultationsCopy.book} />;
}
