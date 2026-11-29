// The app environment every provider tags its data with (Sentry `environment`,
// PostHog `app_env`, RevenueCat sandbox checks). One vocabulary across web,
// native and server: the APP_ENV values in tooling/env.mjs and docs/ENVIRONMENT.md.
export const APP_ENVS = ['development', 'staging', 'production'] as const;
export type AppEnv = (typeof APP_ENVS)[number];

export function isAppEnv(value: unknown): value is AppEnv {
  return typeof value === 'string' && (APP_ENVS as readonly string[]).includes(value);
}

/**
 * Resolves the environment from the first valid candidate. Unknown strings are
 * ignored rather than trusted, so a typo in a host's settings cannot tag
 * production data as `staging`. Falls back to `fallback` (development in dev
 * builds, production otherwise).
 */
export function resolveAppEnv(candidates: readonly (string | undefined | null)[], fallback: AppEnv): AppEnv {
  for (const candidate of candidates) {
    const value = candidate?.trim();
    if (isAppEnv(value)) return value;
  }
  return fallback;
}
