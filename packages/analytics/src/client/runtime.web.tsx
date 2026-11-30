'use client';
// The web runtime, loaded with import() after hydration by AnalyticsRoot:
// config, the persisted consent store and the facade. posthog-js itself is a
// further import(), made only once consent allows it (load-web.ts).
import { Suspense, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { resolveAnalyticsConfig } from '../core/config.ts';
import { createConsentStore, memoryStorage } from '../core/consent.ts';
import { createClientAnalytics } from '../core/facade.ts';
import { connect } from './connect.ts';
import { createDevWarn } from './warn.ts';

const config = resolveAnalyticsConfig({
  key: process.env.NEXT_PUBLIC_POSTHOG_KEY,
  host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  consentRequired: process.env.NEXT_PUBLIC_ANALYTICS_CONSENT_REQUIRED,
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
  const search = useSearchParams().toString();
  useEffect(() => {
    instance.route({ name: pathname, path: pathname, url: window.location.href });
  }, [pathname, search]);
  return null;
}

/** Reports an App Router page view per navigation. Renders nothing. */
export function Root() {
  return (
    <Suspense fallback={null}>
      <PageViews />
    </Suspense>
  );
}
