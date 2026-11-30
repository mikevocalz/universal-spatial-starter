import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BillingCustomerInfo, BillingEntitlement } from '@acme/billing';
import type { EntitlementCheck } from './contract.ts';
import { accessFor, chooseEntitlementView, resolveEntitlementState } from './state.ts';

const NOW = Date.parse('2026-11-29T12:00:00Z');
const DAY = 86_400_000;

function info(overrides: Partial<BillingEntitlement> | null): BillingCustomerInfo {
  const entitlement: BillingEntitlement = {
    identifier: 'studio_plus',
    isActive: true,
    willRenew: true,
    periodType: 'normal',
    store: 'app_store',
    productIdentifier: 'atelier_studio_plus_annual',
    isSandbox: true,
    latestPurchaseAt: NOW - 30 * DAY,
    expiresAt: NOW + 335 * DAY,
    unsubscribeDetectedAt: null,
    billingIssueDetectedAt: null,
    ...overrides,
  };
  return { entitlements: overrides === null ? {} : { studio_plus: entitlement }, managementUrl: null, requestedAt: NOW };
}

const resolve = (overrides: Partial<BillingEntitlement> | null) => resolveEntitlementState(info(overrides), 'studio_plus', NOW);

test('active: renewing with no billing problem', () => {
  const view = resolve({});
  assert.equal(view.state, 'active');
  assert.equal(view.active, true);
  assert.equal(view.source, 'client');
});

test('a free trial counts as active', () => {
  assert.equal(resolve({ periodType: 'trial', expiresAt: NOW + 6 * DAY }).state, 'active');
});

test('grace_period: still entitled while the store retries the renewal', () => {
  const view = resolve({ billingIssueDetectedAt: NOW - DAY, expiresAt: NOW + 5 * DAY });
  assert.equal(view.state, 'grace_period');
  assert.equal(view.active, true);
});

test('billing_issue: retry continues but access is paused (account hold)', () => {
  const view = resolve({ isActive: false, billingIssueDetectedAt: NOW - 10 * DAY, expiresAt: NOW - 3 * DAY });
  assert.equal(view.state, 'billing_issue');
  assert.equal(view.active, false);
});

test('cancelled_active_until: auto-renew off, access until the end date', () => {
  const view = resolve({ willRenew: false, unsubscribeDetectedAt: NOW - DAY });
  assert.equal(view.state, 'cancelled_active_until');
  assert.equal(view.active, true);
  assert.equal(view.expiresAt, NOW + 335 * DAY);
});

test('expired: lapsed after cancelling', () => {
  const view = resolve({ isActive: false, willRenew: false, expiresAt: NOW - DAY, unsubscribeDetectedAt: NOW - 40 * DAY });
  assert.equal(view.state, 'expired');
  assert.equal(view.active, false);
});

test('expired: billing retry gave up (willRenew false)', () => {
  assert.equal(resolve({ isActive: false, willRenew: false, billingIssueDetectedAt: NOW - 70 * DAY, expiresAt: NOW - 60 * DAY }).state, 'expired');
});

test('a refund revokes at once and reads as expired (CANCELLATION, cancel_reason CUSTOMER_SUPPORT)', () => {
  // RevenueCat sends no REFUND event; after a refund CustomerInfo shows the
  // entitlement inactive with its expiry moved to the refund time.
  const view = resolve({ isActive: false, willRenew: false, expiresAt: NOW - 60_000, unsubscribeDetectedAt: NOW - 60_000 });
  assert.equal(view.state, 'expired');
  assert.equal(view.active, false);
});

test('none: never subscribed', () => {
  const view = resolve(null);
  assert.equal(view.state, 'none');
  assert.equal(view.source, 'none');
  assert.equal(resolveEntitlementState(null, 'studio_plus', NOW).state, 'none');
});

test('a stale cached snapshot past its expiry is not a grant', () => {
  assert.equal(resolve({ isActive: true, expiresAt: NOW - DAY }).state, 'expired');
});

test('a lifetime or promotional grant with no expiry stays active', () => {
  assert.equal(resolve({ store: 'promotional', expiresAt: null, willRenew: false }).state, 'cancelled_active_until');
  assert.equal(resolve({ store: 'promotional', expiresAt: null, willRenew: true }).state, 'active');
});

const serverCheck = (state: 'none' | 'active' | 'expired', active: boolean): EntitlementCheck => ({
  userId: 'user_1',
  checkedAt: '2026-11-29T12:00:00.000Z',
  entitlements: {
    studio_plus: { active, state, expiresAt: null, store: active ? 'app_store' : null, environment: 'sandbox', willRenew: active, billingIssueDetectedAt: null },
  },
});

test('the server answer wins over CustomerInfo when they differ', () => {
  const client = info({});
  const view = chooseEntitlementView({ entitlementId: 'studio_plus', server: serverCheck('expired', false), customerInfo: client, now: NOW });
  assert.equal(view.state, 'expired');
  assert.equal(view.source, 'server');
});

test('CustomerInfo is the hint until the server answers', () => {
  const view = chooseEntitlementView({ entitlementId: 'studio_plus', server: null, customerInfo: info({}), now: NOW });
  assert.equal(view.state, 'active');
  assert.equal(view.source, 'client');
});

test('an entitlement missing from the server body reads as none, from the server', () => {
  const view = chooseEntitlementView({ entitlementId: 'other', server: serverCheck('active', true), customerInfo: null, now: NOW });
  assert.deepEqual([view.state, view.source], ['none', 'server']);
});

test('access: only the server grants once it is wired; a 404, network failure or sign-out keeps the hint as verifying', () => {
  const hint = chooseEntitlementView({ entitlementId: 'studio_plus', server: null, customerInfo: info({}), now: NOW });
  const none = chooseEntitlementView({ entitlementId: 'studio_plus', server: null, customerInfo: null, now: NOW });
  const lapsed = chooseEntitlementView({ entitlementId: 'studio_plus', server: null, customerInfo: info({ isActive: false, expiresAt: NOW - DAY, willRenew: false }), now: NOW });
  for (const serverPhase of ['loading', 'unavailable', 'error', 'signed_out'] as const) {
    assert.equal(accessFor({ view: hint, serverPhase }), 'verifying', serverPhase);
    assert.equal(accessFor({ view: lapsed, serverPhase }), 'locked', serverPhase);
  }
  assert.equal(accessFor({ view: none, serverPhase: 'loading' }), 'pending');
  assert.equal(accessFor({ view: hint, serverPhase: 'not_wired' }), 'granted');
  const server = (active: boolean) => chooseEntitlementView({ entitlementId: 'studio_plus', server: serverCheck(active ? 'active' : 'expired', active), customerInfo: info({}), now: NOW });
  assert.equal(accessFor({ view: server(true), serverPhase: 'ok' }), 'granted');
  assert.equal(accessFor({ view: server(false), serverPhase: 'ok' }), 'locked');
  // A failed refresh keeps the last server answer, so a confirmed member stays in.
  assert.equal(accessFor({ view: server(true), serverPhase: 'error' }), 'granted');
});
