import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_HOST, resolveAnalyticsConfig } from './config.ts';
import { sensitiveReason } from './sensitive.ts';

test('no key is unconfigured; consent is required unless set to false', () => {
  assert.equal(resolveAnalyticsConfig({}).status, 'unconfigured');
  assert.equal(resolveAnalyticsConfig({ key: '  ' }).status, 'unconfigured');
  assert.deepEqual(resolveAnalyticsConfig({ key: 'phc_x' }), { status: 'configured', key: 'phc_x', host: DEFAULT_HOST, consentRequired: true });
  const optOut = resolveAnalyticsConfig({ key: 'phc_x', host: 'https://eu.i.posthog.com/', consentRequired: 'FALSE' });
  assert.deepEqual(optOut, { status: 'configured', key: 'phc_x', host: 'https://eu.i.posthog.com', consentRequired: false });
});

test('personal keys and plain-http hosts are errors', () => {
  assert.equal(resolveAnalyticsConfig({ key: 'phx_personal' }).status, 'error');
  assert.equal(resolveAnalyticsConfig({ key: 'phc_x', host: 'http://ingest.example' }).status, 'error');
  assert.equal(resolveAnalyticsConfig({ key: 'phc_x', host: 'http://localhost:8010' }).status, 'configured');
});

test('sensitive routes match concrete paths and ignore route groups', () => {
  assert.equal(sensitiveReason('/checkout'), 'payment');
  assert.equal(sensitiveReason('/orders/123?x=1'), 'account');
  assert.equal(sensitiveReason('/track'), 'account');
  assert.equal(sensitiveReason('/track/123'), 'account');
  assert.equal(sensitiveReason('/(tabs)/account'), 'account');
  assert.equal(sensitiveReason('/(tabs)/account/privacy'), 'account');
  assert.equal(sensitiveReason('/products/oak/ar'), 'camera');
  assert.equal(sensitiveReason('/showroom'), undefined);
  assert.equal(sensitiveReason('/products/oak'), undefined);
});
