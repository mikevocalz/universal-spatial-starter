// Pure flag-to-variant resolution, shared by the hooks and their tests.
import type { FlagValue } from '@acme/analytics';
import { EXPERIMENTS, FEATURE_FLAGS, type ExperimentKey, type FeatureFlagKey, type VariantOf } from './experiments.ts';
import type { FlagDerived } from './safety.ts';

export interface Assignment<V> {
  /** The variant to render. The control whenever the flag is unknown. */
  readonly variant: FlagDerived<V>;
  /** True once flags have loaded (with consent), so a render can wait instead of flashing the control. */
  readonly loaded: boolean;
  /** 'flag' when PostHog assigned the variant, 'default' when this is the safe fallback. */
  readonly source: 'flag' | 'default';
}

export function resolveExperiment<K extends ExperimentKey>(key: K, raw: FlagValue | undefined, loaded: boolean): Assignment<VariantOf<K>> {
  const variants = EXPERIMENTS[key].variants as readonly string[];
  const control = variants[0] as VariantOf<K>;
  if (typeof raw === 'string' && variants.includes(raw)) return { variant: raw as FlagDerived<VariantOf<K>>, loaded, source: 'flag' };
  return { variant: control as FlagDerived<VariantOf<K>>, loaded, source: 'default' };
}

export function resolveFeatureFlag(key: FeatureFlagKey, raw: FlagValue | undefined, loaded: boolean): Assignment<boolean> {
  if (typeof raw === 'boolean') return { variant: raw as FlagDerived<boolean>, loaded, source: 'flag' };
  return { variant: FEATURE_FLAGS[key].defaultValue as FlagDerived<boolean>, loaded, source: 'default' };
}
