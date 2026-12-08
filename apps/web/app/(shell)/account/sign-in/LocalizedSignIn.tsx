'use client';

import { SignInScreen } from '@acme/app/screens/account/SignInScreen';
import { useWebLanguage } from '@acme/app/screens/shell/use-web-language';
import { Section } from '@acme/ui/tw';

export function LocalizedSignIn() {
  const { language } = useWebLanguage();
  return <Section {...{ lang: language }}><SignInScreen language={language} /></Section>;
}
