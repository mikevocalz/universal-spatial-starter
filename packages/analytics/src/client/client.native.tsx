// PLATFORM FORK — native (posthog-react-native). Consent persists in a small
// JSON file through expo-file-system, which posthog-react-native already
// needs for its own storage; the app has no other synchronous store yet.
import { useEffect } from 'react';
import { usePathname, useSegments } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import { resolveAnalyticsConfig } from '../core/config.ts';
import { createConsentStore, memoryStorage, type StateStorage } from '../core/consent.ts';
import { createClientAnalytics } from '../core/facade.ts';
import { connect } from './connect.ts';
import { createDevWarn } from './warn.ts';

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

const config = resolveAnalyticsConfig({
  key: process.env.EXPO_PUBLIC_POSTHOG_KEY,
  host: process.env.EXPO_PUBLIC_POSTHOG_HOST,
  consentRequired: process.env.EXPO_PUBLIC_ANALYTICS_CONSENT_REQUIRED,
});

const warn = createDevWarn(__DEV__);

function fileStorage(): StateStorage {
  const file = (key: string) => new File(Paths.document, `${key}.json`);
  return {
    getItem: (key) => {
      const f = file(key);
      return f.exists ? f.textSync() : null;
    },
    setItem: (key, value) => file(key).writeSync(value),
    removeItem: (key) => {
      const f = file(key);
      if (f.exists) f.delete();
    },
  };
}

function consentStorage(): StateStorage {
  try {
    return fileStorage();
  } catch {
    return memoryStorage();
  }
}

// Metro does not split bundles, so the runtime is imported directly here; the
// bus still holds calls made before the root component starts it.
const instance = createClientAnalytics({
  config,
  consent: createConsentStore(consentStorage),
  identityStorage: consentStorage,
  load: async () => {
    if (config.status !== 'configured') throw new Error('analytics is not configured');
    const { loadNativeEngine } = await import('./load-native.ts');
    return loadNativeEngine(config, warn);
  },
  warn,
});

let started: Promise<void> | undefined;
const start = () => (started ??= connect(instance, config));

/** `['(tabs)', 'products', '[slug]']` → `/products/[slug]`. Groups are not part of the route name. */
function routeName(segments: readonly string[]): string {
  const visible = segments.filter((segment) => !/^\(.*\)$/.test(segment));
  return `/${visible.join('/')}`;
}

/**
 * Mount once inside the root layout. Starts analytics (reads stored consent)
 * and reports an expo-router screen view per route. Renders nothing.
 * posthog-react-native's own screen autocapture covers React Navigation
 * only, so expo-router screens are reported here.
 */
export function AnalyticsRoot() {
  const pathname = usePathname();
  const segments = useSegments();
  const name = routeName(segments);
  useEffect(() => void start(), []);
  useEffect(() => {
    instance.route({ name, path: pathname });
  }, [name, pathname]);
  return null;
}
