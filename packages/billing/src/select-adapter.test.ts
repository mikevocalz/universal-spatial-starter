import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planAdapter } from './select-adapter.ts';

const env = 'EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY';

test('no key: unconfigured with one warning, and the build still boots', () => {
  const plan = planAdapter({ surface: 'play_store', key: undefined, envVar: env, appEnv: 'development' });
  assert.equal(plan.kind, 'unavailable');
  assert.equal(plan.kind === 'unavailable' && plan.status, 'unconfigured');
  assert.equal(plan.kind === 'unavailable' && plan.warn, true);
});

test('a headset build never loads the store SDK, even with a key', () => {
  const plan = planAdapter({ surface: 'xr_account_only', key: 'goog_abc', envVar: env, appEnv: 'production' });
  assert.equal(plan.kind, 'unavailable');
  assert.equal(plan.kind === 'unavailable' && plan.status, 'ready');
  assert.equal(plan.kind === 'unavailable' && plan.warn, false);
});

test('a wrong key is an error state, not unconfigured', () => {
  const plan = planAdapter({ surface: 'play_store', key: 'appl_abc', envVar: env, appEnv: 'development' });
  assert.equal(plan.kind === 'unavailable' && plan.status, 'error');
});

test('a valid key selects RevenueCat for that surface', () => {
  assert.deepEqual(planAdapter({ surface: 'play_store', key: 'goog_abc', envVar: env, appEnv: 'staging' }), {
    kind: 'revenuecat',
    surface: 'play_store',
    apiKey: 'goog_abc',
  });
});
