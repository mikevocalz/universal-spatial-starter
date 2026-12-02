'use client';
import { Link } from 'solito/link';
import { useAnalyticsConsent, useSensitiveScreen } from '@acme/analytics/client';
import { REPLAY_BLOCK } from '@acme/analytics';
import { useSafeInsets } from '@acme/ui';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { privacyCopy } from '../../copy/privacy';
import { entryPath } from '../../navigation/registry';
import { ConsentButton } from './ConsentButton';
import { LINK_TEXT } from '@acme/ui/control-look';

const HEADING_ID = 'consent-prompt-heading';

/**
 * The first-visit consent prompt (docs/design/mobbin/consent.md). A docked
 * panel in the shell's column, never an overlay: it covers nothing, takes no
 * focus and does not block the page, which stays fully usable while it is
 * up. Both answers are the same component, size and tone, side by side, and
 * either one closes it for good. Loaded lazily, only when there is something
 * to ask, by ConsentSlot. NATIVE ONLY: web renders apps/web/app/consent-prompt.tsx,
 * the same design in plain DOM, so its lazy chunk shares no kit module with
 * the shell (sharing makes Turbopack re-split the shell's first-load chunks).
 */
export default function ConsentPrompt() {
  const [, setConsent] = useAnalyticsConsent();
  // Consent screens are replay-sensitive (and nothing records before consent anyway).
  useSensitiveScreen(true);
  const { bottom } = useSafeInsets();
  return (
    <Section
      aria-labelledby={HEADING_ID}
      {...REPLAY_BLOCK}
      style={{ paddingBottom: bottom + 12 }}
      className="w-full shrink-0 border-t border-border bg-surface-raised px-4 pt-3 pb-3 md:px-6"
    >
      <View className="w-full max-w-content-wide gap-3 self-center md:flex-row md:items-center md:gap-6">
        <View className="min-w-0 gap-1 md:flex-1">
          <H2 id={HEADING_ID} className="my-0 font-sans text-base font-semibold text-text">
            {privacyCopy.promptHeading}
          </H2>
          <P className="my-0 font-sans text-sm text-text-muted">{privacyCopy.promptBody}</P>
          <Link href={entryPath('account-privacy')}>
            <View className="min-h-11 justify-center self-start in-focus-visible:outline-2 in-focus-visible:outline-focus">
              <Text className={`font-sans text-sm font-semibold ${LINK_TEXT}`}>{privacyCopy.promptMore}</Text>
            </View>
          </Link>
        </View>
        <View className="flex-row gap-3">
          <ConsentButton title={privacyCopy.promptDecline} onPress={() => setConsent('denied')} />
          <ConsentButton title={privacyCopy.promptAccept} onPress={() => setConsent('granted')} />
        </View>
      </View>
    </Section>
  );
}
