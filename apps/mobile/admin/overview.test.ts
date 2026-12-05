import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAdminOverview } from './overview.ts';

const valid = { principalId: '47', bookedConsultations: 3, failedWebhookEvents: 0 };
test('admin overview keeps only counts from the current verified principal', () => {
  assert.deepEqual(parseAdminOverview({ ...valid, email: 'ignored' }, '47'), { bookedConsultations: 3, failedWebhookEvents: 0 });
  assert.equal(parseAdminOverview(valid, '48'), null);
  assert.equal(parseAdminOverview(valid, ''), null);
});
test('overview distinguishes disabled consultations from a real count of zero', () => {
  assert.deepEqual(parseAdminOverview({ ...valid, bookedConsultations: null }, '47'), {
    bookedConsultations: null, failedWebhookEvents: 0,
  });
  assert.equal(parseAdminOverview({ ...valid, failedWebhookEvents: null }, '47'), null);
});

test('malformed, negative or nonfinite server values never render a dashboard', () => {
  for (const count of [undefined, '3', -1, 0.5, Infinity, NaN]) {
    assert.equal(parseAdminOverview({ ...valid, bookedConsultations: count }, '47'), null);
    assert.equal(parseAdminOverview({ ...valid, failedWebhookEvents: count }, '47'), null);
  }
});

test('the admin workspace and its descendants are excluded from replay', async () => {
  const { sensitiveReason } = await import('../../../packages/analytics/src/core/sensitive.ts');
  assert.equal(sensitiveReason('/admin'), 'account');
  assert.equal(sensitiveReason('/admin/customers/fixture'), 'account');
  assert.equal(sensitiveReason('/showroom'), undefined);
});

test('the admin workspace is a separate root from native shopper screens', async () => {
  const { NAV_REGISTRY, nativeRootScreens } = await import('../../../packages/app/navigation/registry.ts');
  const { BUSINESS_MODULES } = await import('../../../packages/app/business/capabilities.ts');
  const admin = NAV_REGISTRY.find(entry => entry.id === 'admin-workspace');
  assert.deepEqual(admin?.roles, ['admin']);
  assert.deepEqual(admin?.surfaces, ['stack']);
  assert.equal(admin?.auth, 'signed-in');
  assert.ok(!nativeRootScreens(BUSINESS_MODULES).some(route => route.name === 'admin'));
});
