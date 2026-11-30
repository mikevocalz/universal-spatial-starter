// The experiment registry. Each key is a PostHog multivariate feature flag
// with the same key and variants, created in PostHog Experiments. The first
// variant is the control, shown whenever the flag is unknown: unconfigured,
// before consent, before flags load, or for a value not listed here.
import type { UnsafeKeys } from './safety.ts';

export interface ExperimentDefinition<Variant extends string = string> {
  /** What changes for people in the test. Presentation only. */
  readonly description: string;
  /** Where the variants render. */
  readonly surface: string;
  /** The event the experiment is judged on, from the analytics registry. */
  readonly primaryMetric: string;
  /** Control first. */
  readonly variants: readonly [Variant, ...Variant[]];
}

// A key with a forbidden word is typed `never`, so the registry entry fails to compile.
const defineExperiments = <const R extends Record<string, ExperimentDefinition>>(registry: R & Record<UnsafeKeys<R>, never>): R =>
  registry;
const defineFlags = <const R extends Record<string, FeatureFlagDefinition>>(registry: R & Record<UnsafeKeys<R>, never>): R => registry;

export interface FeatureFlagDefinition {
  readonly description: string;
  /** Shown whenever the flag is unknown. */
  readonly defaultValue: boolean;
}

export const EXPERIMENTS = defineExperiments({
  product_recommendation_layout: {
    description: 'How "You may also like" recommendations are laid out under a product.',
    surface: 'Product detail, recommendations rail',
    primaryMetric: 'product_viewed',
    variants: ['control', 'carousel', 'grid', 'room_set'],
  },
  homepage_hero_design: {
    description: 'Which hero opens the home showroom.',
    surface: 'Showroom (home) hero',
    primaryMetric: 'product_viewed',
    variants: ['control', 'editorial', 'spatial_preview', 'collection_grid'],
  },
  studio_plus_paywall_presentation: {
    description: 'How the Studio+ paywall presents the same plans and prices. Never which plans exist or what they cost.',
    surface: 'Studio+ paywall',
    primaryMetric: 'subscription_checkout_started',
    variants: ['control', 'feature_tour', 'comparison_table'],
  },
  onboarding_experience: {
    description: 'The first-run flow after install.',
    surface: 'Onboarding',
    primaryMetric: 'product_viewed',
    variants: ['control', 'style_quiz', 'room_first'],
  },
  product_detail_layout: {
    description: 'The order and weight of media, materials and details on a product page.',
    surface: 'Product detail',
    primaryMetric: 'cart_item_added',
    variants: ['control', 'media_first', 'configurator_first'],
  },
  room_planner_discovery: {
    description: 'Where people find the room planner.',
    surface: 'Showroom and product detail entry points',
    primaryMetric: 'room_project_created',
    variants: ['control', 'tab_entry', 'product_cta'],
  },
});

export type ExperimentKey = keyof typeof EXPERIMENTS;
export type VariantOf<K extends ExperimentKey> = (typeof EXPERIMENTS)[K]['variants'][number];
export const EXPERIMENT_KEYS = Object.keys(EXPERIMENTS) as ExperimentKey[];

/** Boolean release toggles: UI rollouts and kill switches, never access. */
export const FEATURE_FLAGS = defineFlags({
  orbit_lab_quick_look: { description: 'Shows the Quick Look shortcut inside Orbit Lab.', defaultValue: false },
  showroom_spatial_banner: { description: 'Shows the "Step into the showroom" banner on the showroom screen.', defaultValue: false },
});

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;
