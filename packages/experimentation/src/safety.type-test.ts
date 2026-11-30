// Compile-time checks, run by `tsc --noEmit` (typecheck), never imported.
import type { VariantOf } from './experiments.ts';
import { resolveExperiment } from './resolve.ts';
import type { FlagDerived, NotFlagDerived, SafeFlagKey } from './safety.ts';

declare const flaggedAmount: FlagDerived<number>;

declare function chargeFor(sku: string, amountMinor: NotFlagDerived<number>): void;
declare function canUse(feature: string, entitlement: NotFlagDerived<boolean>): boolean;
declare function render(label: string): void;

export function flagSafetyTypes() {
  const hero = resolveExperiment('homepage_hero_design', undefined, false);
  render(hero.variant); // presentation may use a variant freely
  const loaded = hero.loaded;
  canUse('ar', loaded); // plain values pass

  // @ts-expect-error a flag value cannot decide an entitlement
  canUse('ar', resolveExperimentFlag());
  // @ts-expect-error a flag value cannot become an amount
  chargeFor('sku', flaggedAmount);
  chargeFor('sku', 7999);

  const ok: SafeFlagKey<'room_planner_discovery'> = 'room_planner_discovery';
  // @ts-expect-error price words are not allowed in a flag key
  const price: SafeFlagKey<'studio_plus_price_test'> = 'studio_plus_price_test';
  // @ts-expect-error plan words are not allowed in a flag key
  const plan: SafeFlagKey<'annual_plan_hero'> = 'annual_plan_hero';
  const editorial: VariantOf<'homepage_hero_design'> = 'editorial';
  // @ts-expect-error variants are a closed union
  const unknownVariant: VariantOf<'homepage_hero_design'> = 'nope';
  return [ok, price, plan, editorial, unknownVariant];
}

declare function resolveExperimentFlag(): ReturnType<typeof import('./resolve.ts').resolveFeatureFlag>['variant'];
