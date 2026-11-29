'use client';
import { H1, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { recoveryBody, recoveryHeading, recoveryRetry } from '../copy/recovery';

// The screen's one call to action, styled like RootEmptyState's. The web
// build (RecoveryScreen.web.tsx) renders the same tokens as plain elements.
const ACTION =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * The branded screen an error boundary shows in place of a crashed route
 * (native; RecoveryScreen.web.tsx is the web build). `retry` re-renders the route (expo-router's `retry`, Next's
 * `reset`). The boundary reports the error to Sentry; this screen only
 * explains and offers the way back. It never shows the error message, which
 * can carry personal or order details.
 */
export function RecoveryScreen({ retry }: { retry: () => void }) {
  return (
    <View className="flex-1 items-center justify-center bg-bg px-4 py-16">
      <Section role="alert" aria-labelledby="recovery-heading" className="w-full max-w-content-measure gap-4">
        <H1 id="recovery-heading" className="my-0 font-display text-3xl font-bold text-text">
          {recoveryHeading}
        </H1>
        <P className="my-0 font-sans text-lg text-text-muted">{recoveryBody}</P>
        <Pressable role="button" onPress={retry} className={ACTION}>
          <Text className="font-sans text-base font-semibold text-on-cta">{recoveryRetry}</Text>
        </Pressable>
      </Section>
    </View>
  );
}
