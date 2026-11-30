import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BillingError, capabilitiesFor, createUnavailableAdapter, type BillingAdapter, type BillingCustomerInfo, type BillingSurface, type PurchaseOutcome } from '@acme/billing';
import type { EntitlementCheck } from './contract.ts';
import type { ServerEntitlementResult } from './server-client.ts';
import { createEntitlementsStore, type EntitlementsEventName } from './store.ts';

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
  managementUrl: 'https://apps.apple.com/account/subscriptions',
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

function fakeAdapter(
  surface: BillingSurface,
  purchase: () => Promise<PurchaseOutcome>,
  { identified = null, failLogIns = 0 }: { identified?: string | null; failLogIns?: number } = {},
): BillingAdapter & { loggedIn: string[]; loggedOut: () => number; calls: string[]; purchasedAs: (string | null)[] } {
  let info = emptyInfo;
  const loggedIn: string[] = [];
  const calls: string[] = [];
  // Like the native SDK, configure({ appUserID: null }) keeps an id cached from an earlier run.
  let current: string | null = identified;
  let loggedOut = 0;
  let logInFailures = failLogIns;
  const purchasedAs: (string | null)[] = [];
  return {
    loggedIn,
    purchasedAs,
    calls,
    loggedOut: () => loggedOut,
    capabilities: capabilitiesFor(surface),
    status: 'ready',
    reason: null,
    configure: async ({ appUserId } = {}) => {
      if (appUserId) current = appUserId;
    },
    logIn: async (id) => {
      loggedIn.push(id);
      if (logInFailures > 0) {
        logInFailures -= 1;
        throw new BillingError('network', 'logIn failed');
      }
      current = id;
      return info;
    },
    logOut: async () => {
      loggedOut += 1;
      current = null;
    },
    isAnonymous: () => current === null,
    getOfferings: async () => ({ id: 'studio_plus_default', packages: [{ id: '$rc_annual', productId: 'atelier_studio_plus_annual', priceString: '$79.99', currencyCode: 'USD', period: 'P1Y', title: 'Studio+' }] }),
    purchasePackage: async () => {
      calls.push('purchasePackage');
      purchasedAs.push(current);
      const outcome = await purchase();
      if (outcome.kind === 'purchased') info = outcome.customerInfo;
      return outcome;
    },
    restore: async () => {
      calls.push('restore');
      return info;
    },
    getCustomerInfo: async () => info,
    presentPaywall: async () => {
      calls.push('presentPaywall');
      return 'not_presented';
    },
    presentCustomerCenter: async () => {},
    manageSubscriptionUrl: async () => info.managementUrl,
    onCustomerInfo: () => () => {},
  };
}

test('no key: the store reports unconfigured and never offers a purchase', async () => {
  const store = createEntitlementsStore({ createAdapter: async () => createUnavailableAdapter({ surface: 'none', status: 'unconfigured', reason: 'no key' }) });
  await store.getState().loadOffering();
  assert.equal(store.getState().billingStatus, 'unconfigured');
  assert.equal(store.getState().offeringPhase, 'unavailable');
  assert.equal(store.getState().view().state, 'none');
  assert.deepEqual(await store.getState().manage(), { kind: 'none' });
});

test('a purchase the server confirms ends confirmed, with events as hints', async () => {
  const events: EntitlementsEventName[] = [];
  let serverActive = false;
  const store = createEntitlementsStore({
    createAdapter: async () => fakeAdapter('app_store', async () => {
      serverActive = true;
      return { kind: 'purchased', customerInfo: activeInfo };
    }),
    fetchServer: async () => ({ kind: 'ok', check: check(serverActive) }),
    appUserId: 'user_1',
    onEvent: (name) => events.push(name),
  });
  await store.getState().loadOffering();
  assert.equal(store.getState().offering?.packages[0]?.priceString, '$79.99');
  await store.getState().purchase('$rc_annual');
  assert.equal(store.getState().purchasePhase, 'confirmed');
  assert.equal(store.getState().view().source, 'server');
  assert.deepEqual(events, ['subscription_checkout_started']);
});

test('the server wins: a store success the webhook has not delivered stays verifying', async () => {
  let serverActive = false;
  const store = createEntitlementsStore({
    createAdapter: async () => fakeAdapter('app_store', async () => ({ kind: 'purchased', customerInfo: activeInfo })),
    fetchServer: async () => ({ kind: 'ok', check: check(serverActive) }),
    appUserId: 'user_1',
  });
  await store.getState().purchase('$rc_annual');
  assert.equal(store.getState().purchasePhase, 'verifying');
  assert.equal(store.getState().view().active, false);
  serverActive = true;
  await store.getState().refreshServer();
  assert.equal(store.getState().purchasePhase, 'confirmed');
});

test('the server says signed out (401): the purchase hint shows, and opens nothing until the server confirms', async () => {
  const store = createEntitlementsStore({
    createAdapter: async () => fakeAdapter('web_billing', async () => ({ kind: 'purchased', customerInfo: activeInfo })),
    fetchServer: async (): Promise<ServerEntitlementResult> => ({ kind: 'signed_out' }),
    appUserId: 'user_1',
  });
  await store.getState().purchase('$rc_annual');
  assert.equal(store.getState().serverPhase, 'signed_out');
  assert.equal(store.getState().signedIn, false);
  assert.equal(store.getState().view().source, 'client');
  assert.equal(store.getState().view().active, true);
  assert.equal(store.getState().access(), 'verifying');
  assert.equal(store.getState().purchasePhase, 'verifying');
});

test('404 (endpoint not deployed yet): locked and verifying, one dev warning, nothing reported to Sentry', async () => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const store = createEntitlementsStore({
    createAdapter: async () => fakeAdapter('app_store', async () => ({ kind: 'purchased', customerInfo: activeInfo })),
    fetchServer: async (): Promise<ServerEntitlementResult> => ({ kind: 'unavailable', status: 404 }),
    appUserId: 'user_1',
    onError: (domain) => errors.push(domain),
    warn: (message) => warnings.push(message),
  });
  await store.getState().purchase('$rc_annual');
  await store.getState().refreshServer();
  assert.equal(store.getState().serverPhase, 'unavailable');
  assert.equal(store.getState().view().active, true, 'the store\'s answer still shows');
  assert.equal(store.getState().access(), 'verifying');
  assert.equal(store.getState().purchasePhase, 'verifying');
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0] ?? '', /404/);
});

test('5xx, network failures and malformed bodies are still reported, and never unlock', async () => {
  for (const failure of [
    { kind: 'error', status: 503, reason: 'http' },
    { kind: 'error', status: null, reason: 'network' },
    { kind: 'error', status: 200, reason: 'malformed' },
  ] as const) {
    const errors: string[] = [];
    const warnings: string[] = [];
    const store = createEntitlementsStore({
      createAdapter: async () => fakeAdapter('app_store', async () => ({ kind: 'purchased', customerInfo: activeInfo })),
      fetchServer: async (): Promise<ServerEntitlementResult> => failure,
      appUserId: 'user_1',
      onError: (domain) => errors.push(domain),
      warn: (message) => warnings.push(message),
    });
    await store.getState().purchase('$rc_annual');
    assert.equal(store.getState().serverPhase, 'error', failure.reason);
    assert.equal(store.getState().access(), 'verifying', failure.reason);
    assert.ok(errors.includes('entitlements.sync'), failure.reason);
    assert.deepEqual(warnings, [], failure.reason);
  }
});

test('no server check wired: the SDK hint decides, as before', async () => {
  const store = createEntitlementsStore({ createAdapter: async () => fakeAdapter('app_store', async () => ({ kind: 'purchased', customerInfo: activeInfo })), appUserId: 'user_1' });
  await store.getState().purchase('$rc_annual');
  assert.equal(store.getState().access(), 'granted');
  assert.equal(store.getState().purchasePhase, 'confirmed');
});

test('cancel and pending are not failures', async () => {
  const cancelled = createEntitlementsStore({ createAdapter: async () => fakeAdapter('play_store', async () => ({ kind: 'cancelled' })), appUserId: 'user_1' });
  await cancelled.getState().purchase('$rc_annual');
  assert.equal(cancelled.getState().purchasePhase, 'cancelled');
  const pending = createEntitlementsStore({ createAdapter: async () => fakeAdapter('play_store', async () => ({ kind: 'pending' })), appUserId: 'user_1' });
  await pending.getState().purchase('$rc_annual');
  assert.equal(pending.getState().purchasePhase, 'pending');
});

test('errors reach onError with a code and no SDK detail', async () => {
  const errors: { domain: string; message: string; cause: unknown }[] = [];
  const store = createEntitlementsStore({
    createAdapter: async () =>
      fakeAdapter('app_store', async () => {
        throw new BillingError('store_problem', 'receipt=MIIT... user=$RCAnonymousID:abc', { cause: { raw: 'payload' } });
      }),
    onError: (domain, error) => errors.push({ domain, message: error.message, cause: error.cause }),
    appUserId: 'user_1',
  });
  await store.getState().purchase('$rc_annual');
  assert.equal(store.getState().purchaseError, 'store_problem');
  assert.deepEqual(errors, [{ domain: 'purchase.revenuecat', message: 'billing store_problem', cause: undefined }]);
});

test('a failed server refresh keeps the last good answer', async () => {
  let fail = false;
  const store = createEntitlementsStore({
    createAdapter: async () => fakeAdapter('app_store', async () => ({ kind: 'cancelled' })),
    fetchServer: async () => (fail ? { kind: 'error', status: 503, reason: 'http' } : { kind: 'ok', check: check(true) }),
  });
  await store.getState().start();
  fail = true;
  await store.getState().refreshServer();
  assert.equal(store.getState().serverPhase, 'error');
  assert.equal(store.getState().view().active, true);
});

test('sign-in moves RevenueCat to the account id', async () => {
  const adapter = fakeAdapter('app_store', async () => ({ kind: 'cancelled' }));
  const store = createEntitlementsStore({ createAdapter: async () => adapter });
  await store.getState().setAppUserId('user_42');
  assert.deepEqual(adapter.loggedIn, ['user_42']);
  assert.equal(store.getState().signedIn, true);
});

test('sign-out logs RevenueCat out; a repeated id is not a second logIn', async () => {
  const adapter = fakeAdapter('app_store', async () => ({ kind: 'cancelled' }));
  const store = createEntitlementsStore({ createAdapter: async () => adapter });
  await store.getState().setAppUserId('user_42');
  await store.getState().setAppUserId('user_42');
  await store.getState().setAppUserId(null);
  await store.getState().setAppUserId('user_7');
  assert.deepEqual(adapter.loggedIn, ['user_42', 'user_7']);
  assert.equal(adapter.loggedOut(), 1);
  assert.equal(store.getState().signedIn, true);
});

test('stale identity: confirmed signed out at start, but the SDK still holds a user from an earlier run, logs out', async () => {
  // configure({ appUserID: null }) reused user_old; the store asks adapter.isAnonymous(), not a cached flag.
  const adapter = fakeAdapter('app_store', async () => ({ kind: 'cancelled' }), { identified: 'user_old' });
  const store = createEntitlementsStore({ createAdapter: async () => adapter, appUserId: null });
  await store.getState().start();
  assert.equal(adapter.loggedOut(), 1);
  assert.equal(adapter.isAnonymous(), true);
});

test('stale identity: the same happens when the sign-out is confirmed after billing started', async () => {
  const adapter = fakeAdapter('app_store', async () => ({ kind: 'cancelled' }), { identified: 'user_old' });
  const store = createEntitlementsStore({ createAdapter: async () => adapter });
  await store.getState().start();
  assert.equal(adapter.loggedOut(), 0, 'unknown is not signed out');
  await store.getState().setAppUserId(undefined);
  assert.equal(adapter.loggedOut(), 0, 'a pending or failed read never logs out');
  await store.getState().setAppUserId(null);
  assert.equal(adapter.loggedOut(), 1);
});

test('stale identity: an anonymous SDK is not logged out', async () => {
  const adapter = fakeAdapter('app_store', async () => ({ kind: 'cancelled' }));
  const store = createEntitlementsStore({ createAdapter: async () => adapter, appUserId: null });
  await store.getState().start();
  await store.getState().setAppUserId(null);
  assert.equal(adapter.loggedOut(), 0);
});

test('account switch A to B ends as B: the answer still in flight for A is dropped', async () => {
  const adapter = fakeAdapter('app_store', async () => ({ kind: 'cancelled' }));
  const pending: ((result: ServerEntitlementResult) => void)[] = [];
  const store = createEntitlementsStore({
    createAdapter: async () => adapter,
    fetchServer: () => new Promise<ServerEntitlementResult>((resolve) => pending.push(resolve)),
    appUserId: 'user_a',
  });
  void store.getState().start();
  await new Promise((resolve) => setTimeout(resolve, 0));
  const switching = store.getState().setAppUserId('user_b');
  await new Promise((resolve) => setTimeout(resolve, 0));
  // A's answer lands after the switch: it is for the previous account and is dropped.
  pending[0]?.({ kind: 'ok', check: { ...check(true), userId: 'user_a' } });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(store.getState().server, null);
  assert.notEqual(store.getState().access(), 'granted');
  assert.equal(pending.length, 2);
  pending[1]?.({ kind: 'ok', check: { ...check(false), userId: 'user_b' } });
  await switching;
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(store.getState().server?.userId, 'user_b');
  assert.equal(store.getState().access(), 'locked');
  assert.deepEqual(adapter.loggedIn, ['user_b']);
});

test('an ok answer for another account than the current one never lands', async () => {
  const store = createEntitlementsStore({
    createAdapter: async () => fakeAdapter('app_store', async () => ({ kind: 'cancelled' })),
    fetchServer: async () => ({ kind: 'ok', check: { ...check(true), userId: 'user_a' } }),
    appUserId: 'user_b',
  });
  await store.getState().start();
  assert.equal(store.getState().server, null);
  assert.notEqual(store.getState().access(), 'granted');
});

test('signed out: purchase, restore and the native paywall need a Better Auth account and never reach the SDK', async () => {
  for (const appUserId of [null, undefined]) {
    const adapter = fakeAdapter('app_store', async () => ({ kind: 'purchased', customerInfo: activeInfo }));
    const store = createEntitlementsStore({ createAdapter: async () => adapter, appUserId });
    await store.getState().purchase('$rc_annual');
    await store.getState().restore();
    assert.equal(await store.getState().presentPaywall({ featureId: 'lighting', source: 'premium_gate' }), false);
    assert.deepEqual(adapter.calls, [], String(appUserId));
    assert.equal(store.getState().purchasePhase, 'idle');
    assert.equal(store.getState().restorePhase, 'idle');
    assert.equal(store.getState().paywallContext?.featureId, 'lighting', 'the plans screen still knows the feature');
  }
});

test('restore reports what it found as a client hint', async () => {
  const events: [string, unknown][] = [];
  const store = createEntitlementsStore({
    createAdapter: async () => fakeAdapter('app_store', async () => ({ kind: 'cancelled' })),
    onEvent: (name, props) => events.push([name, props.active]),
    appUserId: 'user_1',
  });
  await store.getState().restore();
  assert.equal(store.getState().restorePhase, 'nothing_found');
  assert.deepEqual(events, [['subscription_restored', false]]);
});

test('manage opens Customer Center natively, and managementURL where it cannot open or on the web', async () => {
  const native = createEntitlementsStore({ createAdapter: async () => fakeAdapter('app_store', async () => ({ kind: 'cancelled' })) });
  assert.deepEqual(await native.getState().manage(), { kind: 'customer_center' });

  const errors: string[] = [];
  const broken = createEntitlementsStore({
    createAdapter: async () => {
      const adapter = fakeAdapter('play_store', async () => ({ kind: 'purchased', customerInfo: activeInfo }));
      return { ...adapter, presentCustomerCenter: async () => Promise.reject(new BillingError('store_problem', 'no center')) };
    },
    onError: (domain) => errors.push(domain),
    appUserId: 'user_1',
  });
  await broken.getState().purchase('$rc_annual');
  assert.deepEqual(await broken.getState().manage(), { kind: 'url', url: 'https://apps.apple.com/account/subscriptions' });
  assert.deepEqual(errors, ['purchase.revenuecat']);

  const web = createEntitlementsStore({ createAdapter: async () => fakeAdapter('web_billing', async () => ({ kind: 'purchased', customerInfo: activeInfo })), appUserId: 'user_1' });
  assert.deepEqual(await web.getState().manage(), { kind: 'none' }, 'nothing to manage before a purchase');
  await web.getState().purchase('$rc_annual');
  assert.deepEqual(await web.getState().manage(), { kind: 'url', url: 'https://apps.apple.com/account/subscriptions' });
});

test('native paywall: a purchase there unlocks only once the server agrees', async () => {
  let serverActive = false;
  const store = createEntitlementsStore({
    createAdapter: async () => {
      const adapter = fakeAdapter('app_store', async () => ({ kind: 'purchased', customerInfo: activeInfo }));
      return {
        ...adapter,
        presentPaywall: async () => {
          await adapter.purchasePackage('$rc_annual');
          return 'purchased';
        },
      };
    },
    fetchServer: async () => ({ kind: 'ok', check: check(serverActive) }),
    appUserId: 'user_1',
  });
  assert.equal(await store.getState().presentPaywall({ featureId: 'lighting', source: 'premium_gate' }), true);
  assert.equal(store.getState().customerInfo?.entitlements.studio_plus?.isActive, true, 'the SDK hint says active');
  assert.equal(store.getState().view().active, false, 'the server has not seen it yet');
  assert.equal(store.getState().purchasePhase, 'verifying');
  serverActive = true;
  await store.getState().refreshServer();
  assert.equal(store.getState().view().active, true);
  assert.equal(store.getState().purchasePhase, 'confirmed');
});

test('web: no native paywall, so PremiumGate falls back to the plans screen', async () => {
  const store = createEntitlementsStore({ createAdapter: async () => fakeAdapter('web_billing', async () => ({ kind: 'cancelled' })) });
  assert.equal(await store.getState().presentPaywall({ featureId: 'lighting', source: 'premium_gate' }), false);
  assert.equal(store.getState().paywallContext?.featureId, 'lighting');
});

test('headsets: status only, so the paywall falls back to the plans screen', async () => {
  const store = createEntitlementsStore({ createAdapter: async () => createUnavailableAdapter({ surface: 'xr_account_only', status: 'ready', reason: 'account only' }) });
  assert.equal(await store.getState().presentPaywall({ featureId: 'lighting', source: 'premium_gate' }), false);
  await store.getState().loadOffering();
  assert.equal(store.getState().offeringPhase, 'unavailable');
});

test('a failed logIn on an account switch blocks purchase, restore and the paywall until a logIn succeeds', async () => {
  const adapter = fakeAdapter('app_store', async () => ({ kind: 'cancelled' }), { failLogIns: 2 });
  const store = createEntitlementsStore({ createAdapter: async () => adapter, appUserId: 'user_a' });
  await store.getState().start();
  // The switch's logIn fails: the SDK still follows user_a.
  await store.getState().setAppUserId('user_b');
  assert.equal(store.getState().signedIn, true);
  // The purchase retries logIn once, that fails too, and nothing reaches checkout.
  await store.getState().purchase('$rc_annual');
  assert.deepEqual(adapter.purchasedAs, []);
  assert.equal(store.getState().purchasePhase, 'failed');
  assert.equal(store.getState().purchaseError, 'network');
  // The next attempt's logIn succeeds, so checkout runs as user_b, never user_a.
  await store.getState().purchase('$rc_annual');
  assert.deepEqual(adapter.purchasedAs, ['user_b']);
  assert.deepEqual(adapter.loggedIn, ['user_b', 'user_b', 'user_b']);
});

test('a failed logIn also blocks restore and the paywall', async () => {
  const adapter = fakeAdapter('app_store', async () => ({ kind: 'cancelled' }), { failLogIns: 3 });
  const store = createEntitlementsStore({ createAdapter: async () => adapter, appUserId: 'user_a' });
  await store.getState().start();
  await store.getState().setAppUserId('user_b');
  await store.getState().restore();
  assert.equal(store.getState().restorePhase, 'failed');
  assert.equal(await store.getState().presentPaywall({ source: 'membership', featureId: null }), false);
  assert.deepEqual(adapter.calls, []);
});

test('a purchase started during an account switch waits for it and runs as the new account', async () => {
  const adapter = fakeAdapter('app_store', async () => ({ kind: 'cancelled' }));
  const store = createEntitlementsStore({ createAdapter: async () => adapter, appUserId: 'user_a' });
  await store.getState().start();
  const switching = store.getState().setAppUserId('user_b');
  const buying = store.getState().purchase('$rc_annual');
  await Promise.all([switching, buying]);
  assert.deepEqual(adapter.purchasedAs, ['user_b']);
});
