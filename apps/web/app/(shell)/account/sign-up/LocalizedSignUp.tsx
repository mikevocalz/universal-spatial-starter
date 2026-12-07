'use client';

import { SignUpScreen } from '@acme/app/screens/account/SignUpScreen';
import { useWebLanguage } from '@acme/app/screens/shell/use-web-language';
import { Section } from '@acme/ui/tw';

export function LocalizedSignUp() {
  const { language } = useWebLanguage();
  return <Section {...{ lang: language }}><SignUpScreen language={language} /></Section>;
}
