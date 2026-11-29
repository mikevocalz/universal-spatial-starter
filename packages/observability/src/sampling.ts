import type { AppEnv } from './app-env.ts';

export interface SamplingRates {
  /** Share of traces (transactions / root spans) sent. */
  traces: number;
  /** Share of sampled traces that also carry a profile. Native only. */
  profiles: number;
}

/**
 * Defaults per environment (packages/observability/README.md, "Sampling").
 * Development keeps everything so a local run shows every span; staging keeps
 * enough to compare a release candidate with production; production keeps a
 * tenth, which is enough for p75 Web Vitals and app-start percentiles at the
 * starter's traffic without filling the Sentry quota.
 */
export const DEFAULT_SAMPLING: Readonly<Record<AppEnv, Readonly<SamplingRates>>> = {
  development: { traces: 1, profiles: 1 },
  staging: { traces: 0.5, profiles: 0.5 },
  production: { traces: 0.1, profiles: 0.1 },
};

/** Parses a rate override. Anything that is not a number from 0 to 1 is ignored. */
export function parseRate(value: string | undefined | null): number | undefined {
  if (value === undefined || value === null || value.trim() === '') return undefined;
  const rate = Number(value);
  return Number.isFinite(rate) && rate >= 0 && rate <= 1 ? rate : undefined;
}

/**
 * The rates for this environment, with optional overrides from the
 * environment variables each runtime reads (`*_SENTRY_TRACES_SAMPLE_RATE`,
 * `*_SENTRY_PROFILES_SAMPLE_RATE`). An invalid override falls back to the
 * default instead of failing the build.
 */
export function resolveSampling(appEnv: AppEnv, overrides: { traces?: string; profiles?: string } = {}): SamplingRates {
  const base = DEFAULT_SAMPLING[appEnv];
  return {
    traces: parseRate(overrides.traces) ?? base.traces,
    profiles: parseRate(overrides.profiles) ?? base.profiles,
  };
}
