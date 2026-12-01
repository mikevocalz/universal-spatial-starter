'use client';
// PLATFORM FORK — Expo web (posthog-js), never Next App Router. Screens import `analytics` and the
// hooks from here: bus.ts, a call queue and a snapshot. The Expo web runtime (config,
// consent store, facade) is loaded with import() after hydration;
// posthog-js, the registry and the scrubber are a further chunk, fetched
// only with consent.
import { useEffect, useState, type ComponentType } from 'react';

export { analytics } from './bus.ts';
export {
  useAnalytics,
  useAnalyticsConsent,
  useAnalyticsStatus,
  useConsentPromptVisible,
  useFlagsLoaded,
  useFlagValue,
  useSensitiveScreen,
} from './hooks.ts';

/**
 * Mount once in the root layout. Fetches the runtime after hydration, which
 * reads stored consent and reports a page view per navigation. Renders nothing.
 */
export function AnalyticsRoot() {
  const [Root, setRoot] = useState<ComponentType | null>(null);
  useEffect(() => {
    import('./runtime.expo-web.tsx').then(
      (m) => {
        void m.start();
        setRoot(() => m.Root);
      },
      () => undefined,
    );
  }, []);
  return Root ? <Root /> : null;
}
