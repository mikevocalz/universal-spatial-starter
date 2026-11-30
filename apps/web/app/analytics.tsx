'use client';
import { useEffect, useState, type ComponentType } from 'react';

/**
 * Mount once in the root layout. All of analytics in the browser (stored
 * consent, page views, the consent prompt) arrives after hydration in one
 * lazy chunk, so first-load JS carries only this component; posthog-js is a
 * further chunk fetched only with consent. Renders nothing until then.
 */
export function AnalyticsHost() {
  const [Runtime, setRuntime] = useState<ComponentType | null>(null);
  useEffect(() => {
    import('./analytics-runtime').then(
      (m) => setRuntime(() => m.AnalyticsRuntime),
      () => undefined,
    );
  }, []);
  return Runtime ? <Runtime /> : null;
}
