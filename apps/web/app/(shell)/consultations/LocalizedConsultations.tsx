'use client';

import { lazy, Suspense } from 'react';
import { bookingCopyFor } from '@acme/app/copy/consultations-localized';
import { useWebLanguage } from '@acme/app/screens/shell/use-web-language';
import { P, Section } from '@acme/ui/tw';

const ConsultationsScreen = lazy(() => import('@acme/app/screens/inbox/ConsultationsScreen')
  .then(m => ({ default: m.ConsultationsScreen })));

export function LocalizedConsultations() {
  const { language } = useWebLanguage();
  return <Section {...{ lang: language }}>
    <Suspense fallback={<P role="status">{bookingCopyFor(language).loading}</P>}>
      <ConsultationsScreen language={language} storefront />
    </Suspense>
  </Section>;
}
