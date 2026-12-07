'use client';

import { ConsultationsScreen } from '@acme/app/screens/inbox/ConsultationsScreen';
import { useWebLanguage } from '@acme/app/screens/shell/use-web-language';
import { Section } from '@acme/ui/tw';

export function LocalizedConsultations() {
  const { language } = useWebLanguage();
  return <Section {...{ lang: language }}><ConsultationsScreen language={language} storefront /></Section>;
}
