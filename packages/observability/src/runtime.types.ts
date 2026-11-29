import type { AppEnv } from './app-env.ts';

export type RuntimePlatform = 'ios' | 'android' | 'web' | 'server';

/**
 * What every provider needs to know about the running build. Sentry uses it
 * for `release`, `dist` and tags; PostHog for super-properties; billing for
 * sandbox decisions. Nothing here identifies a person.
 */
export interface RuntimeInfo {
  appEnv: AppEnv;
  platform: RuntimePlatform;
  /** Marketing version, for example `0.1.0`. */
  version: string;
  /** Native build number (CFBundleVersion / versionCode) or the web build id. */
  build: string | null;
  /** `<bundle id>@<version>+<build>` on native, `<app>@<version>` on web and server. */
  release: string;
}
