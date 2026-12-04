'use client';

import type { ComponentProps, ComponentType } from 'react';
import { Link } from 'solito/link';
import { useAnalyticsConsent, useSensitiveScreen } from '@acme/analytics/client';
import { privacyCopy } from '@acme/app/copy/privacy';
import { H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { LINK_TEXT } from '@acme/ui/control-look';

const HEADING_ID = 'consent-prompt-heading';
/** Matches the registry; verified by the consent dock test. */
export const PRIVACY_PATH = '/account/privacy';
const SensitiveSection: ComponentType<ComponentProps<typeof Section> & { dataSet: { phNoCapture: string } }> = Section;

/** The dock stays in the page flow and never takes focus from the current task. */
export function ConsentPrompt() {
  const [, setConsent] = useAnalyticsConsent();
  useSensitiveScreen(true);

  return (
    <SensitiveSection aria-labelledby={HEADING_ID} dataSet={{ phNoCapture: 'true' }} className="w-full shrink-0 border-t border-border bg-surface-raised px-4 py-4 md:px-10">
      <View className="mx-auto w-full max-w-content-wide gap-4 md:flex-row md:items-center md:gap-6">
        <View className="min-w-0 gap-1 md:flex-1">
          <H2 id={HEADING_ID} className="my-0 font-sans text-base font-semibold text-text">{privacyCopy.promptHeading}</H2>
          <P className="my-0 font-sans text-sm text-text-muted">{privacyCopy.promptBody}</P>
          <Link href={PRIVACY_PATH} className="self-start">
            <View className="min-h-11 justify-center">
              <Text className={`font-sans text-sm font-semibold ${LINK_TEXT}`}>{privacyCopy.promptMore}</Text>
            </View>
          </Link>
        </View>
        <View className="flex-row flex-wrap gap-3">
          {(['denied', 'granted'] as const).map((answer) => (
            <Pressable key={answer} role="button" onPress={() => setConsent(answer)}
              className="min-h-11 flex-1 items-center justify-center border border-border-strong bg-surface-raised px-4 py-2 hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:flex-none">
              <Text className="font-sans text-sm font-semibold text-text">{answer === 'denied' ? privacyCopy.promptDecline : privacyCopy.promptAccept}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </SensitiveSection>
  );
}
