import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EXPERIMENT_KEYS, EXPERIMENTS, FEATURE_FLAGS } from './experiments.ts';
import { resolveExperiment, resolveFeatureFlag } from './resolve.ts';
import { isSafeFlagKey } from './safety.ts';
import { EVENT_NAMES } from '../../analytics/src/core/events.ts';

test('the six experiments, each with a control first and distinct variants', () => {
  assert.deepEqual(EXPERIMENT_KEYS, [
    'product_recommendation_layout',
    'homepage_hero_design',
    'studio_plus_paywall_presentation',
    'onboarding_experience',
    'product_detail_layout',
    'room_planner_discovery',
  ]);
  for (const key of EXPERIMENT_KEYS) {
    const { variants, primaryMetric } = EXPERIMENTS[key];
    assert.equal(variants[0], 'control', key);
    assert.equal(new Set(variants).size, variants.length, key);
    assert.ok((EVENT_NAMES as readonly string[]).includes(primaryMetric), `${key}: ${primaryMetric}`);
  }
});

test('every registered key passes the runtime key guard', () => {
  for (const key of [...EXPERIMENT_KEYS, ...Object.keys(FEATURE_FLAGS)]) assert.ok(isSafeFlagKey(key), key);
});

test('keys that read like access or money decisions are refused', () => {
  for (const key of ['studio_plus_price_test', 'annual_plan_hero', 'free_trial_length', 'admin_tools', 'unlock_ar', 'Has-Caps']) {
    assert.equal(isSafeFlagKey(key), false, key);
  }
  assert.equal(isSafeFlagKey('room_planner_discovery'), true);
});

test('unknown or missing flag values fall back to the control', () => {
  assert.deepEqual(resolveExperiment('homepage_hero_design', undefined, false), { variant: 'control', loaded: false, source: 'default' });
  assert.deepEqual(resolveExperiment('homepage_hero_design', 'retired_variant', true), { variant: 'control', loaded: true, source: 'default' });
  assert.deepEqual(resolveExperiment('homepage_hero_design', true, true), { variant: 'control', loaded: true, source: 'default' });
  assert.deepEqual(resolveExperiment('homepage_hero_design', 'editorial', true), { variant: 'editorial', loaded: true, source: 'flag' });
});

test('boolean flags fall back to their default', () => {
  assert.deepEqual(resolveFeatureFlag('orbit_lab_quick_look', 'on', true), { variant: false, loaded: true, source: 'default' });
  assert.deepEqual(resolveFeatureFlag('orbit_lab_quick_look', true, true), { variant: true, loaded: true, source: 'flag' });
});

test('the experiment performance dashboard covers every experiment', () => {
  const dashboard = readFileSync(new URL('../../analytics/dashboards/10-experiment-performance.json', import.meta.url), 'utf8');
  for (const key of EXPERIMENT_KEYS) assert.ok(dashboard.includes(`"${key}"`), key);
});
