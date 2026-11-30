import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capabilitiesFor, resolveBillingSurface } from './surface.ts';

test('phones and browsers sell through their own store', () => {
  assert.equal(resolveBillingSurface({ platform: 'ios', xrHost: null }), 'app_store');
  assert.equal(resolveBillingSurface({ platform: 'android', xrHost: null }), 'play_store');
  assert.equal(resolveBillingSurface({ platform: 'web', xrHost: null }), 'web_billing');
});

test('Quest and PICO builds never assume Google Play Billing', () => {
  assert.equal(resolveBillingSurface({ platform: 'android', xrHost: 'meta-horizon' }), 'xr_account_only');
  assert.equal(resolveBillingSurface({ platform: 'android', xrHost: 'pico' }), 'xr_account_only');
});

test('Android XR ships Google Play, so it sells like Android', () => {
  assert.equal(resolveBillingSurface({ platform: 'android', xrHost: 'android-xr' }), 'play_store');
});

test('a native visionOS target is account-only; unknown platforms sell nothing', () => {
  assert.equal(resolveBillingSurface({ platform: 'ios', xrHost: 'visionos' }), 'xr_account_only');
  assert.equal(resolveBillingSurface({ platform: 'windows', xrHost: null }), 'none');
});

test('account-only surfaces offer no purchase, restore, paywall or Customer Center', () => {
  const caps = capabilitiesFor('xr_account_only');
  assert.deepEqual([caps.purchase, caps.restore, caps.paywall, caps.customerCenter, caps.customerInfo], [false, false, false, false, false]);
});

test('web sells through Web Billing: no store restore, paywall or Customer Center', () => {
  const caps = capabilitiesFor('web_billing');
  assert.deepEqual([caps.purchase, caps.restore, caps.paywall, caps.customerCenter, caps.customerInfo], [true, false, false, false, true]);
});

test('the stores sell and restore, with the RevenueCat paywall and Customer Center', () => {
  for (const surface of ['app_store', 'play_store'] as const) {
    const caps = capabilitiesFor(surface);
    assert.deepEqual([caps.purchase, caps.restore, caps.paywall, caps.customerCenter, caps.customerInfo], [true, true, true, true, true]);
  }
});
