import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeCustomerInfo, pickPackages, safeManagementUrl } from './normalize.ts';
import { isUserCancellation, toBillingError } from './errors.ts';

const base = {
  identifier: 'studio_plus',
  isActive: true,
  willRenew: true,
  productIdentifier: 'atelier_studio_plus_annual',
  isSandbox: true,
};

test('reads react-native-purchases ISO strings', () => {
  const info = normalizeCustomerInfo({
    entitlements: { all: { studio_plus: { ...base, store: 'APP_STORE', periodType: 'NORMAL', expirationDate: '2027-11-29T00:00:00.000Z', billingIssueDetectedAt: null } } },
    managementURL: 'https://apps.apple.com/account/subscriptions',
    requestDate: '2026-11-29T00:00:00.000Z',
  });
  const e = info.entitlements.studio_plus;
  assert.equal(e?.store, 'app_store');
  assert.equal(e?.periodType, 'normal');
  assert.equal(e?.expiresAt, Date.parse('2027-11-29T00:00:00.000Z'));
  assert.equal(info.managementUrl, 'https://apps.apple.com/account/subscriptions');
});

test('reads purchases-js Date objects', () => {
  const info = normalizeCustomerInfo({
    entitlements: { all: { studio_plus: { ...base, store: 'rc_billing', periodType: 'normal', expirationDate: new Date(1_800_000_000_000), unsubscribeDetectedAt: new Date(1_790_000_000_000) } } },
    managementURL: null,
    requestDate: new Date(1_780_000_000_000),
  });
  assert.equal(info.entitlements.studio_plus?.store, 'rc_billing');
  assert.equal(info.entitlements.studio_plus?.unsubscribeDetectedAt, 1_790_000_000_000);
  assert.equal(info.requestedAt, 1_780_000_000_000);
  assert.equal(info.managementUrl, null);
});

test('only https management links pass', () => {
  assert.equal(safeManagementUrl('javascript:alert(1)'), null);
  assert.equal(safeManagementUrl('http://example.com'), null);
  assert.equal(safeManagementUrl('not a url'), null);
  assert.equal(safeManagementUrl('https://billing.revenuecat.com/portal'), 'https://billing.revenuecat.com/portal');
});

test('keeps only packages the plan config knows, in config order', () => {
  const pkg = (id: string) => ({ id, productId: id, priceString: '$1', currencyCode: 'USD', period: 'P1Y', title: id });
  const offering = pickPackages('studio_plus_default', [pkg('$rc_monthly'), pkg('surprise'), pkg('$rc_annual')], ['$rc_annual', '$rc_monthly']);
  assert.deepEqual(offering.packages.map((p) => p.id), ['$rc_annual', '$rc_monthly']);
});

test('maps both SDK error shapes to the same codes', () => {
  assert.equal(isUserCancellation({ code: '1' }), true);
  assert.equal(isUserCancellation({ errorCode: 1 }), true);
  assert.equal(isUserCancellation({ userCancelled: true, code: '0' }), true);
  assert.equal(toBillingError({ code: '20', message: 'x' }).code, 'payment_pending');
  assert.equal(toBillingError({ errorCode: 10 }).code, 'network');
  assert.equal(toBillingError(new Error('boom')).code, 'unknown');
});
