import type { RuntimeInfo } from '@acme/observability/runtime';

/**
 * Super-properties on every event: which build and environment sent it.
 * Named `app_*` so they never collide with PostHog's own `$app_*` keys.
 */
export function superProperties(runtime: RuntimeInfo): Record<string, string> {
  return {
    app_env: runtime.appEnv,
    app_platform: runtime.platform,
    app_version: runtime.version,
    app_release: runtime.release,
  };
}
