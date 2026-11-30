export { EXPERIMENT_KEYS, EXPERIMENTS, FEATURE_FLAGS } from './src/experiments.ts';
export type { ExperimentDefinition, ExperimentKey, FeatureFlagDefinition, FeatureFlagKey, VariantOf } from './src/experiments.ts';
export { useExperiment, useFeatureFlag } from './src/hooks.ts';
export { resolveExperiment, resolveFeatureFlag } from './src/resolve.ts';
export type { Assignment } from './src/resolve.ts';
export { FORBIDDEN_KEY_WORDS, isSafeFlagKey } from './src/safety.ts';
export type { FlagDerived, ForbiddenKeyWord, NotFlagDerived, SafeFlagKey } from './src/safety.ts';
export { treeshakeProbeExperimentation } from './__treeshake-probe.ts';
