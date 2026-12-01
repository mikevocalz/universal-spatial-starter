'use client';
// The Expo web runtime, loaded with import() after hydration by AnalyticsRoot:
// config, the persisted consent store and the facade. posthog-js itself is a
// further import(), made only once consent allows it (load-web.ts).
import { useEffect } from 'react';
import { usePathname, useGlobalSearchParams } from 'expo-router';
import { resolveAnalyticsConfig } from '../core/config.ts';
import { createConsentStore, memoryStorage } from '../core/consent.ts';
import { createClientAnalytics } from '../core/facade.ts';
import { connect } from './connect.ts';
import { createDevWarn } from './warn.ts';

const config = resolveAnalyticsConfig({
  key: process.env.EXPO_PUBLIC_POSTHOG_KEY,
  host: process.env.EXPO_PUBLIC_POSTHOG_HOST,
  consentRequired: process.env.EXPO_PUBLIC_ANALYTICS_CONSENT_REQUIRED,
});

const warn = createDevWarn(process.env.NODE_ENV !== 'production');

const localStore = () => {
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined;
  }
};

const instance = createClientAnalytics({
  config,
  consent: createConsentStore(() => localStore() ?? memoryStorage()),
  identityStorage: () => localStore() ?? memoryStorage(),
  load: () =>
    config.status === 'configured'
      ? import('./load-web.ts').then((m) => m.loadWebEngine(config, warn))
      : Promise.reject(new Error('analytics is not configured')),
  warn,
});

let started: Promise<void> | undefined;
/** Reads stored consent, then attaches to the bus so held calls replay. Idempotent. */
export const start = () => (started ??= connect(instance, config));

function PageViews() {
  const pathname = usePathname();
  // Subscribe to Expo Router query changes (including same-path navigation).
  const params = useGlobalSearchParams();
  const search = JSON.stringify(params);
  useEffect(() => {
    instance.route({ name: pathname, path: pathname, url: window.location.href });
  }, [pathname, search]);
  return null;
}

/** Reports an Expo Router web page view per navigation. Renders nothing. */
export function Root() {
  return <PageViews />;
}
