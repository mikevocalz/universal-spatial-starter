// posthog-react-native behind the AnalyticsDriver seam. The client is built
// only after consent (the facade calls this lazily), so a person who never
// consents never causes a request: not even the feature-flag preload.
//
// Withdrawal: optOut() stops events but not /flags requests (@posthog/core
// 1.69.2 checks only its constructor-time `disabled` before fetching flags,
// and exposes no switch to turn them off later). The SDK fetches flags only
// at construction, on identify, group or person-property changes, and on
// reloadFeatureFlags(); it has no timer or foreground reload. After
// withdrawal the facade forwards none of those and reads no flags, so no
// flag request follows. See docs/analytics/posthog.md, "Flags after
// withdrawal".
import { PostHog } from 'posthog-react-native';
import { getRuntimeInfo } from '@acme/observability/runtime';
import type { AnalyticsConfig } from '../core/config.ts';
import { createEngine, type Engine } from '../core/engine.ts';
import { sanitizeEvent } from '../core/sanitize.ts';
import type { AnalyticsDriver } from '../core/types.ts';
import { superProperties } from '../core/super-properties.ts';

type Configured = Extract<AnalyticsConfig, { status: 'configured' }>;

export function loadNativeEngine(config: Configured, warn: (message: string) => void): Engine {
  const client = new PostHog(config.key, {
    host: config.host,
    personProfiles: 'identified_only',
    // Off until the facade's optIn(), which runs only while consent allows it.
    defaultOptIn: false,
    persistence: 'file',
    captureAppLifecycleEvents: true,
    preloadFeatureFlags: true,
    // Sentry owns crashes and errors (docs/adr/0019).
    errorTracking: { autocapture: false },
    // Mobile replay needs @posthog/react-native-plugin, a native module this
    // PR does not add (docs/analytics/posthog.md, "Session replay").
    enableSessionReplay: false,
    sessionReplayConfig: { maskAllTextInputs: true, maskAllImages: true, maskAllSandboxedViews: true, captureLog: false, captureNetworkTelemetry: false },
    // In-app surveys need PostHogSurveyProvider mounted; until a screen hosts
    // one, skip the survey fetch.
    disableSurveys: true,
    before_send: (event) => (event ? sanitizeEvent(event) : null),
  });
  let flagsLoaded = false;
  let optedOutOnce = false;
  client.onFeatureFlags(() => {
    flagsLoaded = true;
  });
  const driver: AnalyticsDriver = {
    capture: (event, properties) => client.capture(event, properties as never),
    screen: (name, properties) => void client.screen(name, properties as never),
    identify: (userId) => client.identify(userId),
    alias: (alias) => client.alias(alias),
    reset: () => client.reset(),
    group: (type, key, properties) => client.group(type, key, properties as never),
    register: (properties) => void client.register(properties as never),
    // React Native has no session-scoped super-properties; campaign params are web-only.
    registerForSession: () => undefined,
    optIn: () => {
      void client.optIn();
      // Flags read before a withdrawal may be stale; fetch them again on re-consent.
      if (optedOutOnce) client.reloadFeatureFlags();
    },
    optOut: () => {
      optedOutOnce = true;
      void client.optOut();
    },
    getFlag: (key) => client.getFeatureFlag(key),
    flagsLoaded: () => flagsLoaded,
    onFlags: (listener) => client.onFeatureFlags(() => listener()),
    setReplay: () => undefined,
  };
  return createEngine(driver, { superProperties: superProperties(getRuntimeInfo()), replay: false, warn });
}
