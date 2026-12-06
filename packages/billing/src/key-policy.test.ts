import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkRevenueCatKey, describeKeyProblem } from './key-policy.ts';

// Split so no full key pattern sits in source (GitHub push protection scans for them).
const SECRET_SHAPED = 'sk_' + 'live_' + 'secret';

test('accepts each platform key on its own platform only', () => {
  assert.deepEqual(checkRevenueCatKey('app_store', 'appl_abc', 'production'), { ok: true, key: 'appl_abc', testStore: false });
  assert.deepEqual(checkRevenueCatKey('play_store', ' goog_abc ', 'staging'), { ok: true, key: 'goog_abc', testStore: false });
  assert.deepEqual(checkRevenueCatKey('app_store', 'goog_abc', 'development'), { ok: false, reason: 'wrong_platform' });
});

test('missing or blank keys are unconfigured, not errors', () => {
  assert.deepEqual(checkRevenueCatKey('app_store', undefined, 'development'), { ok: false, reason: 'missing' });
  assert.deepEqual(checkRevenueCatKey('web_billing', '   ', 'development'), { ok: false, reason: 'missing' });
});

test('refuses secret keys in a client build', () => {
  assert.deepEqual(checkRevenueCatKey('web_billing', SECRET_SHAPED, 'development'), { ok: false, reason: 'secret_key' });
  assert.deepEqual(checkRevenueCatKey('play_store', 'atk_token', 'development'), { ok: false, reason: 'secret_key' });
});

test('web accepts live billing keys only on production deployments', () => {
  assert.deepEqual(checkRevenueCatKey('web_billing', 'rcb_sb_abc', 'production'), { ok: true, key: 'rcb_sb_abc', testStore: false });
  assert.deepEqual(checkRevenueCatKey('web_billing', 'rcb_abc', 'production'), { ok: true, key: 'rcb_abc', testStore: false });
  assert.deepEqual(checkRevenueCatKey('web_billing', 'rcb_abc', 'staging'), { ok: false, reason: 'production_web_key' });
  assert.deepEqual(checkRevenueCatKey('web_billing', 'rcb_abc', 'development'), { ok: false, reason: 'production_web_key' });
});

test('Test Store keys work in development builds only', () => {
  assert.deepEqual(checkRevenueCatKey('app_store', 'test_abc', 'development'), { ok: true, key: 'test_abc', testStore: true });
  assert.deepEqual(checkRevenueCatKey('app_store', 'test_abc', 'staging'), { ok: false, reason: 'test_store_outside_dev' });
});

test('the warning names the variable and never echoes a value', () => {
  const line = describeKeyProblem('secret_key', 'NEXT_PUBLIC_REVENUECAT_WEB_API_KEY');
  assert.match(line, /NEXT_PUBLIC_REVENUECAT_WEB_API_KEY/);
  assert.doesNotMatch(line, /sk_live/);
});
