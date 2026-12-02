'use client';
import { Suspense, lazy } from 'react';
import { Platform } from 'react-native';
import { useAnalyticsConsent, useAnalyticsStatus, useSensitiveScreen } from '@acme/analytics/client';
import { REPLAY_BLOCK } from '@acme/analytics';
import { H1, H2, P, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { privacyCopy } from '../../copy/privacy';

const ConsentSwitch = lazy(() => import('./ConsentSwitch'));

function stateLine(status: ReturnType<typeof useAnalyticsStatus>, on: boolean): string {
  if (status === 'starting') return privacyCopy.stateStarting;
  if (status === 'unconfigured' || status === 'error') return privacyCopy.stateUnavailable;
  return on ? privacyCopy.stateOn : privacyCopy.stateOff;
}

function Bullets({ id, heading, items }: { id: string; heading: string; items: readonly string[] }) {
  return (
    <Section aria-labelledby={id} className="gap-3 border-t border-border pt-6">
      <H2 id={id} className="my-0 font-display text-xl font-semibold text-text">
        {heading}
      </H2>
      <View role="list" className="gap-2">
        {items.map((item) => (
          <View key={item} role="listitem" className="flex-row gap-3">
            <Text aria-hidden className="font-sans text-base text-text-muted">
              –
            </Text>
            <Text className="min-w-0 flex-1 font-sans text-base text-text">{item}</Text>
          </View>
        ))}
      </View>
    </Section>
  );
}

/**
 * Account > Analytics and privacy: the one place to change the consent
 * choice and see what it covers. The switch writes the same stored choice
 * as the first-visit prompt. Replay-sensitive: listed in SENSITIVE_ROUTES
 * and held here as well.
 */
export function PrivacyScreen() {
  useSensitiveScreen(true);
  const status = useAnalyticsStatus();
  const [consent, setConsent] = useAnalyticsConsent();
  const on = consent === 'granted';
  const unavailable = status === 'unconfigured' || status === 'error';
  return (
    <StorefrontPage
      className="flex-1 bg-bg"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="w-full max-w-content-measure gap-8 self-center px-4 pb-24 pt-8 md:px-10"
    >
      {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{privacyCopy.title}</H1> : null}
      <P className="my-0 font-sans text-lg text-text-muted">{privacyCopy.intro}</P>
      <View {...REPLAY_BLOCK} className="gap-3 rounded-media border border-border bg-surface-raised p-4">
        {/* Holds the switch's height while it loads, so nothing shifts. */}
        <Suspense fallback={<View className="min-h-11" />}>
          <ConsentSwitch on={on} disabled={status === 'starting' || unavailable} onChange={(next) => setConsent(next ? 'granted' : 'denied')} />
        </Suspense>
        <Text role="status" className="font-sans text-sm text-text-muted">
          {stateLine(status, on)}
        </Text>
      </View>
      <Bullets id="privacy-collected" heading={privacyCopy.collectedHeading} items={privacyCopy.collected} />
      <Bullets id="privacy-never" heading={privacyCopy.neverHeading} items={privacyCopy.neverCollected} />
      <Section aria-labelledby="privacy-replay" className="gap-3 border-t border-border pt-6">
        <H2 id="privacy-replay" className="my-0 font-display text-xl font-semibold text-text">
          {privacyCopy.replayHeading}
        </H2>
        <P className="my-0 font-sans text-base text-text">{privacyCopy.replayBody}</P>
      </Section>
    </StorefrontPage>
  );
}
