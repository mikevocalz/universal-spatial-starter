// React hooks over @acme/analytics' flag reader. They never throw and never
// suspend: until PostHog answers (or with no key or no consent) they return
// the safe default.
import { useFlagsLoaded, useFlagValue } from '@acme/analytics/client';
import type { ExperimentKey, FeatureFlagKey, VariantOf } from './experiments.ts';
import { resolveExperiment, resolveFeatureFlag, type Assignment } from './resolve.ts';

/** The variant of a registered experiment, or its control. */
export function useExperiment<K extends ExperimentKey>(key: K): Assignment<VariantOf<K>> {
  return resolveExperiment(key, useFlagValue(key), useFlagsLoaded());
}

/** A registered boolean flag, or its default. */
export function useFeatureFlag(key: FeatureFlagKey): Assignment<boolean> {
  return resolveFeatureFlag(key, useFlagValue(key), useFlagsLoaded());
}
