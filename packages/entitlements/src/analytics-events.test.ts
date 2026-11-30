// Every event the client store can emit, checked against the @acme/analytics
// registry the way the client adapter checks it before sending: a client
// event (never a server-only one), only registry properties, every required
// one present, enum values in range and strings within their length. The
// server side has the same check for the webhook's events
// (packages/payload/src/__tests__/entitlements.test.ts). The registry is a
// dev dependency only; at runtime this package imports no analytics code.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVENTS, eventSource, isEventName, isServerOnlyEvent } from '@acme/analytics';
import { capabilitiesFor, type BillingAdapter, type BillingCustomerInfo, type BillingSurface, type PaywallOutcome } from '@acme/billing';
import type { EntitlementCheck } from './contract.ts';
import { createEntitlementsStore, type EntitlementsEventName, type EntitlementsEventProps } from './store.ts';

const NOW = Date.now();
const activeInfo: BillingCustomerInfo = {
  entitlements: {
    studio_plus: {
      identifier: 'studio_plus',
      isActive: true,
      willRenew: true,
      periodType: 'normal',
      store: 'app_store',
      productIdentifier: 'atelier_studio_plus_annual',
      isSandbox: true,
      latestPurchaseAt: NOW,
      expiresAt: NOW + 365 * 86_400_000,
      unsubscribeDetectedAt: null,
      billingIssueDetectedAt: null,
    },
  },
  managementUrl: null,
  requestedAt: NOW,
};
const emptyInfo: BillingCustomerInfo = { entitlements: {}, managementUrl: null, requestedAt: NOW };

function check(active: boolean): EntitlementCheck {
  return {
    userId: 'user_1',
    checkedAt: new Date(NOW).toISOString(),
    entitlements: {
      studio_plus: { active, state: active ? 'active' : 'none', expiresAt: null, store: active ? 'app_store' : null, environment: 'sandbox', willRenew: active, billingIssueDetectedAt: null },
    },
  };
}

function adapterFor(surface: BillingSurface, paywall: PaywallOutcome): BillingAdapter {
  let info = emptyInfo;
  return {
    capabilities: capabilitiesFor(surface),
    status: 'ready',
    reason: null,
    configure: async () => {},
    logIn: async () => info,
    logOut: async () => {},
    isAnonymous: () => false,
    getOfferings: async () => ({ id: 'studio_plus_default', packages: [{ id: '$rc_annual', productId: 'atelier_studio_plus_annual', priceString: '$79.99', currencyCode: 'USD', period: 'P1Y', title: 'Studio+' }] }),
    purchasePackage: async () => {
      info = activeInfo;
      return { kind: 'purchased', customerInfo: activeInfo };
    },
    restore: async () => info,
    getCustomerInfo: async () => info,
    presentPaywall: async () => paywall,
    presentCustomerCenter: async () => {},
    manageSubscriptionUrl: async () => null,
    onCustomerInfo: () => () => {},
  };
}

type Shape = Readonly<Record<string, { kind: string; optional: boolean; values?: readonly string[]; max?: number; min?: number }>>;

function assertInRegistry(name: string, properties: EntitlementsEventProps): void {
  assert.ok(isEventName(name), `${name} is in the analytics registry`);
  assert.equal(eventSource(name), 'client', `${name} is a client event`);
  assert.ok(!isServerOnlyEvent(name), `${name} is not server-only`);
  const shape = EVENTS[name].properties as Shape;
  for (const key of Object.keys(properties)) assert.ok(key in shape, `${name}.${key} is a registry property`);
  for (const [key, field] of Object.entries(shape)) {
    const value = properties[key];
    if (value === undefined) {
      assert.ok(field.optional, `${name}.${key} is required`);
      continue;
    }
    if (field.kind === 'enum') assert.ok(field.values!.includes(value as string), `${name}.${key}=${String(value)} is one of ${field.values!.join(', ')}`);
    if (field.kind === 'string') assert.ok(typeof value === 'string' && value.length > 0 && value.length <= field.max!, `${name}.${key} is a short string`);
    if (field.kind === 'boolean') assert.equal(typeof value, 'boolean', `${name}.${key} is a boolean`);
    if (field.kind === 'int') assert.ok(Number.isSafeInteger(value) && (value as number) >= field.min!, `${name}.${key} is a whole number`);
  }
}

test('every event the store emits validates against the analytics registry', async () => {
  const emitted: [EntitlementsEventName, EntitlementsEventProps][] = [];
  const surfaces: BillingSurface[] = ['app_store', 'play_store', 'web_billing', 'xr_account_only', 'none'];
  const outcomes: PaywallOutcome[] = ['purchased', 'restored', 'cancelled', 'not_presented', 'error'];
  for (const surface of surfaces)
    for (const paywall of outcomes)
      for (const serverActive of [false, true]) {
        const store = createEntitlementsStore({
          createAdapter: async () => adapterFor(surface, paywall),
          fetchServer: async () => ({ kind: 'ok', check: check(serverActive) }),
          appUserId: 'user_1',
          onEvent: (name, props) => emitted.push([name, props]),
        });
        store.getState().reportFeatureSelected('lighting');
        store.getState().setPaywallContext({ featureId: 'lighting', source: 'premium_gate' });
        store.getState().reportPaywallViewed('membership');
        await store.getState().presentPaywall({ featureId: 'lighting', source: 'premium_gate' });
        await store.getState().loadOffering();
        await store.getState().purchase('$rc_annual');
        store.getState().resetPurchase();
        store.getState().setPaywallContext(null);
        await store.getState().purchase('$rc_annual');
        await store.getState().restore();
        await store.getState().manage();
      }

  for (const [name, props] of emitted) assertInRegistry(name, props);
  // Each event the type allows was emitted at least once, so none escapes the check above.
  const all: readonly EntitlementsEventName[] = ['paywall_viewed', 'premium_feature_selected', 'subscription_checkout_started'];
  assert.deepEqual([...new Set(emitted.map(([name]) => name))].sort(), [...all].sort());

  // A checkout names a registry store, and only surfaces that sell emit one.
  const stores = new Set(emitted.filter(([name]) => name === 'subscription_checkout_started').map(([, props]) => props.store));
  assert.deepEqual([...stores].sort(), ['app_store', 'play_store', 'web']);
  // No property carries a price, a product id or the account id.
  const text = JSON.stringify(emitted);
  assert.ok(!text.includes('79.99') && !text.includes('atelier_studio_plus_annual') && !text.includes('user_1'), text);
});

test('the store maps its own words to the registry\'s', async () => {
  const emitted: [EntitlementsEventName, EntitlementsEventProps][] = [];
  let serverActive = false;
  const store = createEntitlementsStore({
    createAdapter: async () => adapterFor('play_store', 'not_presented'),
    fetchServer: async () => ({ kind: 'ok', check: check(serverActive) }),
    appUserId: 'user_1',
    onEvent: (name, props) => emitted.push([name, props]),
  });
  await store.getState().start();
  store.getState().reportFeatureSelected('lighting');
  store.getState().setPaywallContext({ featureId: 'lighting', source: 'premium_gate' });
  store.getState().reportPaywallViewed('premium_gate');
  await store.getState().purchase('$rc_annual');
  assert.deepEqual(emitted, [
    ['premium_feature_selected', { feature: 'lighting', gated: true }],
    ['paywall_viewed', { placement: 'premium_gate' }],
    ['subscription_checkout_started', { plan_id: 'studio_plus', store: 'play_store', placement: 'premium_gate' }],
  ]);
  emitted.length = 0;
  serverActive = true;
  await store.getState().refreshServer();
  store.getState().reportFeatureSelected('lighting');
  assert.deepEqual(emitted, [['premium_feature_selected', { feature: 'lighting', gated: false }]], 'the server granted it');
});
