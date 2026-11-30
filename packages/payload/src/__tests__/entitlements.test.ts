// Unit tests for the pure parts of the RevenueCat sync: state derivation for
// every lifecycle state, the sandbox and production split, event parsing and
// mapping, the auth header check and the env reader. Fixtures are made up
// here; none comes from a RevenueCat account.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { productIdsFor, productMatches, STUDIO_PLUS } from '../entitlements/plans.ts';
import { accessEndsAt, better, deriveProjection, effective, ENTITLEMENT_STATES, RC_ENVIRONMENTS, stateOf, STORES, toStore, viewAt, type Projection, type RcSubscriber, type RcSubscription } from '../entitlements/state.ts';
import { viewOf } from '../entitlements/read.ts';
import { configureServerHooks, emitServerEvent } from '../hooks.ts';
import { authHeaderMatches } from '../revenuecat/auth.ts';
import { readRevenueCatEnv } from '../revenuecat/env.ts';
import { EVENTS, isEventName } from '@acme/analytics';
import { ENTITLEMENT_STATES as CLIENT_STATES, ENTITLEMENT_STORES as CLIENT_STORES } from '@acme/entitlements/contract';
import {
  parsePendingServerEvent,
  parseRcWebhook,
  pendingServerEvent,
  primaryUserId,
  SERVER_EVENTS,
  serverEventFor,
  serverEventName,
  toUserId,
  userIdsOf,
  type RcEvent,
} from '../revenuecat/events.ts';
import { fetchSubscriber, REVENUECAT_API } from '../revenuecat/rest.ts';
import { subjectOf, toVerified } from '../revenuecat/webhook.ts';

const NOW = Date.parse('2026-12-01T12:00:00.000Z');
const DAY = 86_400_000;
const at = (offsetDays: number) => new Date(NOW + offsetDays * DAY).toISOString();
const APPLE = STUDIO_PLUS.appleProductId;
const GOOGLE = `${STUDIO_PLUS.googleProductId}:annual-base`;

function sub(overrides: Partial<RcSubscription> = {}): RcSubscription {
  return { store: 'app_store', is_sandbox: false, purchase_date: at(-30), expires_date: at(335), ...overrides };
}

function subscriber(subscriptions: Record<string, RcSubscription>): RcSubscriber {
  return { entitlements: { studio_plus: { product_identifier: Object.keys(subscriptions)[0] ?? APPLE, expires_date: null } }, subscriptions };
}

describe('entitlement state', () => {
  it('reads each lifecycle state from one subscription', () => {
    assert.equal(stateOf(sub(), NOW), 'active');
    assert.equal(stateOf(sub({ unsubscribe_detected_at: at(-1) }), NOW), 'cancelled_active_until');
    assert.equal(stateOf(sub({ billing_issues_detected_at: at(-1) }), NOW), 'billing_issue');
    assert.equal(stateOf(sub({ expires_date: at(-1), grace_period_expires_date: at(6), billing_issues_detected_at: at(-1) }), NOW), 'grace_period');
    assert.equal(stateOf(sub({ expires_date: at(-1) }), NOW), 'expired');
    assert.equal(stateOf(sub({ expires_date: at(-10), grace_period_expires_date: at(-3) }), NOW), 'expired');
  });

  it('treats a refund as expired at once, even inside the paid period', () => {
    assert.equal(stateOf(sub({ refunded_at: at(-1) }), NOW), 'expired');
    const p = deriveProjection(subscriber({ [APPLE]: sub({ refunded_at: at(-1) }) }), 'studio_plus', 'production', NOW);
    assert.equal(p.state, 'expired');
    assert.equal(p.willRenew, false);
  });

  it('treats no expiry as a lifetime or promotional grant', () => {
    const p = deriveProjection(subscriber({ [APPLE]: sub({ expires_date: null, store: 'promotional' }) }), 'studio_plus', 'production', NOW);
    assert.equal(p.state, 'active');
    assert.equal(p.store, 'promotional');
    assert.equal(p.willRenew, false);
  });

  it('says none for a subscriber with nothing that grants the entitlement', () => {
    assert.equal(deriveProjection({}, 'studio_plus', 'production', NOW).state, 'none');
    assert.equal(deriveProjection({ subscriptions: { some_other_product: sub() } }, 'studio_plus', 'production', NOW).state, 'none');
    // A product RevenueCat itself attaches to the entitlement counts, even if this server does not list it.
    assert.equal(deriveProjection(subscriber({ rc_billing_studio_plus: sub({ store: 'rc_billing' }) }), 'studio_plus', 'production', NOW).state, 'active');
  });

  it('matches Google Play products by subscription id with any base plan', () => {
    assert.ok(productMatches(GOOGLE, STUDIO_PLUS.googleProductId));
    assert.ok(!productMatches('atelier_studio_plus_other', STUDIO_PLUS.googleProductId));
    assert.deepEqual(productIdsFor('studio_plus'), [STUDIO_PLUS.appleProductId, STUDIO_PLUS.googleProductId]);
    const p = deriveProjection(subscriber({ [GOOGLE]: sub({ store: 'play_store' }) }), 'studio_plus', 'production', NOW);
    assert.equal(p.state, 'active');
    assert.equal(p.store, 'play_store');
  });

  it('keeps sandbox and production purchases apart', () => {
    const both = subscriber({ [APPLE]: sub({ is_sandbox: true }), [GOOGLE]: sub({ store: 'play_store', expires_date: at(-2) }) });
    assert.equal(deriveProjection(both, 'studio_plus', 'sandbox', NOW).state, 'active');
    assert.equal(deriveProjection(both, 'studio_plus', 'production', NOW).state, 'expired');
  });

  it('takes the best of several purchases: active over expired, then the later end', () => {
    const p = deriveProjection(
      subscriber({ [APPLE]: sub({ expires_date: at(-5) }), [GOOGLE]: sub({ store: 'play_store', expires_date: at(100) }) }),
      'studio_plus',
      'production',
      NOW,
    );
    assert.equal(p.store, 'play_store');
    assert.equal(p.periodEndsAt, at(100));
  });

  it('ranks overlapping purchases by when access ends, grace included', () => {
    // Apple in billing grace through next week; Google cancelled, paid through tomorrow.
    const apple = sub({ expires_date: at(-1), grace_period_expires_date: at(7), billing_issues_detected_at: at(-2) });
    const google = sub({ store: 'play_store', expires_date: at(1), unsubscribe_detected_at: at(-3) });
    for (const subscriptions of [{ [APPLE]: apple, [GOOGLE]: google }, { [GOOGLE]: google, [APPLE]: apple }]) {
      const p = deriveProjection(subscriber(subscriptions), 'studio_plus', 'production', NOW);
      assert.equal(p.store, 'app_store');
      assert.equal(p.state, 'grace_period');
      assert.equal(p.gracePeriodEndsAt, at(7));
      assert.equal(accessEndsAt(p), Date.parse(at(7)));
    }
    // The paid period alone still decides when there is no grace.
    const later = deriveProjection(subscriber({ [APPLE]: sub({ expires_date: at(1) }), [GOOGLE]: sub({ store: 'play_store', expires_date: at(3) }) }), 'studio_plus', 'production', NOW);
    assert.equal(later.store, 'play_store');

    // effective() ranks environments the same way: two days on, the paid row
    // has lapsed and the one in grace still holds access.
    const inGrace = deriveProjection(subscriber({ [APPLE]: apple }), 'studio_plus', 'production', NOW);
    const paid = deriveProjection(subscriber({ [GOOGLE]: { ...google, is_sandbox: true } }), 'studio_plus', 'sandbox', NOW);
    for (const rows of [[inGrace, paid], [paid, inGrace]]) {
      assert.equal(effective(rows, 'studio_plus', true, NOW).environment, 'production');
      const later2 = effective(rows, 'studio_plus', true, NOW + 2 * DAY);
      assert.equal(later2.environment, 'production');
      assert.equal(later2.state, 'grace_period');
    }
  });

  it('breaks ties as before: active first, lifetime last of all, then the first candidate', () => {
    const row = (overrides: Partial<Projection>): Projection => ({
      entitlementId: 'studio_plus',
      environment: 'production',
      state: 'active',
      store: 'app_store',
      productId: APPLE,
      periodEndsAt: at(5),
      gracePeriodEndsAt: null,
      willRenew: true,
      billingIssueDetectedAt: null,
      ...overrides,
    });
    // The same access end, one from the paid period and one from grace: the first wins, either way round.
    const paid = row({});
    const grace = row({ state: 'billing_issue', store: 'play_store', periodEndsAt: at(2), gracePeriodEndsAt: at(5) });
    assert.equal(accessEndsAt(paid), accessEndsAt(grace));
    assert.equal(better(paid, grace), paid);
    assert.equal(better(grace, paid), grace);
    // A grace end before the period end never shortens access.
    assert.equal(accessEndsAt(row({ gracePeriodEndsAt: at(1) })), Date.parse(at(5)));
    // Active beats inactive whatever the dates.
    const refunded = row({ state: 'expired', periodEndsAt: at(300), gracePeriodEndsAt: at(310), willRenew: false });
    assert.equal(better(refunded, paid), paid);
    // A lifetime grant beats any dated access; none loses to everything.
    const lifetime = row({ periodEndsAt: null, willRenew: false });
    assert.equal(better(row({ periodEndsAt: at(1), gracePeriodEndsAt: at(400) }), lifetime), lifetime);
    const nothing = row({ state: 'none', store: null, productId: null, periodEndsAt: null, willRenew: false });
    assert.equal(accessEndsAt(nothing), -1);
    assert.equal(better(nothing, row({ state: 'expired', periodEndsAt: at(-30), willRenew: false })).state, 'expired');
  });

  it("ends a non-renewing purchase where RevenueCat's entitlement ends it, never as a lifetime grant", () => {
    const PASS = 'atelier_studio_plus_year_pass';
    const pass = (expires: string | null): RcSubscriber => ({
      entitlements: { studio_plus: { product_identifier: PASS, expires_date: expires } },
      non_subscriptions: { [PASS]: [{ id: 'np_fake_1', store: 'app_store', is_sandbox: false, purchase_date: at(-200) }] },
    });
    const lapsed = deriveProjection(pass(at(-1)), 'studio_plus', 'production', NOW);
    assert.equal(lapsed.state, 'expired');
    assert.equal(lapsed.periodEndsAt, at(-1));
    const current = deriveProjection(pass(at(165)), 'studio_plus', 'production', NOW);
    assert.equal(current.state, 'active');
    assert.equal(current.periodEndsAt, at(165));
    assert.equal(current.willRenew, false);
    // A one-time purchase RevenueCat itself gives no end stays a lifetime grant.
    assert.equal(deriveProjection(pass(null), 'studio_plus', 'production', NOW).periodEndsAt, null);
  });

  it('reads a stored active row as expired once its period and grace have passed', () => {
    const stored: Projection = { ...deriveProjection(subscriber({ [APPLE]: sub({ expires_date: at(10) }) }), 'studio_plus', 'production', NOW) };
    assert.equal(viewAt(stored, NOW).state, 'active');
    assert.equal(viewAt(stored, NOW + 11 * DAY).state, 'expired');
    const withGrace = { ...stored, gracePeriodEndsAt: at(16) };
    assert.equal(viewAt(withGrace, NOW + 11 * DAY).state, 'grace_period');
  });

  it('ignores sandbox projections where sandbox is not allowed', () => {
    const sandbox = deriveProjection(subscriber({ [APPLE]: sub({ is_sandbox: true }) }), 'studio_plus', 'sandbox', NOW);
    assert.equal(effective([sandbox], 'studio_plus', false, NOW).state, 'none');
    assert.equal(effective([sandbox], 'studio_plus', false, NOW).environment, 'production');
    assert.equal(effective([sandbox], 'studio_plus', true, NOW).state, 'active');
  });

  it('answers the contract shape, active for every state that holds the entitlement', () => {
    for (const [state, active] of [
      ['active', true],
      ['grace_period', true],
      ['billing_issue', true],
      ['cancelled_active_until', true],
      ['expired', false],
      ['none', false],
    ] as const) {
      const p: Projection = { entitlementId: 'studio_plus', environment: 'production', state, store: null, productId: null, periodEndsAt: null, gracePeriodEndsAt: null, willRenew: false, billingIssueDetectedAt: null };
      const view = viewOf(p);
      assert.equal(view.active, active, state);
      assert.deepEqual(Object.keys(view).sort(), ['active', 'billingIssueDetectedAt', 'environment', 'expiresAt', 'state', 'store', 'willRenew']);
    }
  });

  it('maps stores to the contract values and drops the rest', () => {
    assert.equal(toStore('app_store'), 'app_store');
    assert.equal(toStore('mac_app_store'), 'app_store');
    assert.equal(toStore('rc_billing'), 'rc_billing');
    assert.equal(toStore('amazon'), null);
    assert.equal(toStore(undefined), null);
  });
});

function rcBody(event: Record<string, unknown>) {
  return { api_version: '1.0', event: { id: 'evt-unit-0001', type: 'INITIAL_PURCHASE', environment: 'PRODUCTION', event_timestamp_ms: NOW, app_user_id: '17', ...event } };
}

function parsed(event: Record<string, unknown>): RcEvent {
  const result = parseRcWebhook(rcBody(event));
  assert.ok(result.ok);
  return result.event;
}

describe('RevenueCat events', () => {
  it('refuses bodies that are not RevenueCat events', () => {
    assert.equal(parseRcWebhook(null).ok, false);
    assert.equal(parseRcWebhook({}).ok, false);
    assert.equal(parseRcWebhook(rcBody({ id: '' })).ok, false);
    assert.equal(parseRcWebhook(rcBody({ environment: 'STAGING' })).ok, false);
    assert.equal(parseRcWebhook(rcBody({ event_timestamp_ms: 'yesterday' })).ok, false);
    assert.equal(parseRcWebhook(rcBody({ environment: undefined })).ok, false, 'only a TRANSFER may leave environment out');
    assert.equal(parseRcWebhook(rcBody({ type: 'TRANSFER', environment: 'STAGING' })).ok, false);
  });

  it('accepts a TRANSFER that does not say its environment, and stores it as unknown', () => {
    // RevenueCat documents `environment` as sometimes missing on TRANSFER.
    for (const environment of [undefined, null]) {
      const e = parsed({ type: 'TRANSFER', environment, store: 'APP_STORE', app_user_id: undefined, transferred_from: ['17'], transferred_to: ['23'] });
      assert.equal(e.environment, null);
      const verified = toVerified(e, '{}');
      assert.equal(verified.environment, 'unknown');
      assert.equal(verified.subject, '17,23');
      assert.deepEqual(verified.serverEvent, { name: 'subscription_restored', properties: { plan_id: 'studio_plus', store: 'app_store', provider: 'revenuecat' }, distinctId: '23' });
    }
    assert.equal(toVerified(parsed({ environment: 'SANDBOX' }), '{}').environment, 'sandbox');
  });

  it('keeps a pending server event that reads back unchanged, and refuses anything else', () => {
    const pending = pendingServerEvent(parsed({ type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT', store: 'PLAY_STORE', price: 79.99, product_id: 'atelier_studio_plus' }));
    assert.deepEqual(pending, { name: 'subscription_cancelled', properties: { plan_id: 'studio_plus', store: 'play_store', provider: 'revenuecat', reason: 'refund' }, distinctId: '17' });
    assert.ok(!JSON.stringify(pending).includes('79.99') && !JSON.stringify(pending).includes('atelier_studio_plus'));
    assert.deepEqual(parsePendingServerEvent(JSON.parse(JSON.stringify(pending))), pending);
    assert.equal(pendingServerEvent(parsed({ type: 'BILLING_ISSUE' })), null);
    assert.equal(pendingServerEvent(parsed({ app_user_id: '$RCAnonymousID:00aa11bb' })), null);
    const good = { name: 'subscription_renewed', properties: { plan_id: 'studio_plus' }, distinctId: '17' };
    for (const bad of [null, [], 'x', { ...good, name: 'purchase_refunded' }, { ...good, distinctId: 'someone@example.com' }, { ...good, properties: { price: '79.99' } }, { ...good, properties: { plan_id: 7 } }]) {
      assert.equal(parsePendingServerEvent(bad), null, JSON.stringify(bad));
    }
  });

  it('keeps only ids it uses, never prices or attributes', () => {
    const e = parsed({ price: 79.99, currency: 'USD', subscriber_attributes: { $email: { value: 'someone@example.com' } }, entitlement_ids: ['studio_plus', 'unknown'] });
    assert.ok(!JSON.stringify(e).includes('example.com'));
    assert.ok(!JSON.stringify(e).includes('79.99'));
    assert.deepEqual(e.entitlementIds, ['studio_plus']);
  });

  it('maps app user ids to this server\'s user ids, and anonymous ids to nothing', () => {
    assert.equal(toUserId('17'), 17);
    assert.equal(toUserId('$RCAnonymousID:0a1b2c'), undefined);
    assert.equal(toUserId('017'), undefined);
    assert.deepEqual(userIdsOf(parsed({ aliases: ['17', '$RCAnonymousID:aa', '23'] })), [17, 23]);
  });

  it('names both sides of a transfer, the receiver first for server events', () => {
    const transfer = parsed({ type: 'TRANSFER', app_user_id: undefined, transferred_from: ['17'], transferred_to: ['23'] });
    assert.deepEqual(userIdsOf(transfer), [17, 23]);
    assert.equal(primaryUserId(transfer), 23);
    assert.equal(subjectOf(transfer), '17,23');
  });

  it('maps lifecycle events to server events', () => {
    const cases: [string, string | null][] = [
      ['INITIAL_PURCHASE', 'subscription_activated'],
      ['NON_RENEWING_PURCHASE', 'subscription_activated'],
      ['RENEWAL', 'subscription_renewed'],
      ['CANCELLATION', 'subscription_cancelled'],
      ['EXPIRATION', 'subscription_expired'],
      ['UNCANCELLATION', 'subscription_restored'],
      ['TRANSFER', 'subscription_restored'],
      ['BILLING_ISSUE', null],
      ['PRODUCT_CHANGE', null],
      ['TEST', null],
    ];
    for (const [type, name] of cases) assert.equal(serverEventName({ type }), name, type);
  });

  // The analytics registry rejects an event that misses a required property
  // or has a value outside its enum, so every event the webhook can emit is
  // checked against it here, the way @acme/analytics/server checks it.
  function assertInRegistry(name: string, properties: Readonly<Record<string, unknown>>): void {
    assert.ok(isEventName(name), `${name} is in the analytics registry`);
    const shape = EVENTS[name].properties as Readonly<Record<string, { kind: string; optional: boolean; values?: readonly string[]; max?: number }>>;
    for (const key of Object.keys(properties)) assert.ok(key in shape, `${name}.${key} is a registry property`);
    for (const [key, field] of Object.entries(shape)) {
      const value = properties[key];
      if (value === undefined) {
        assert.ok(field.optional, `${name}.${key} is required`);
        continue;
      }
      if (field.kind === 'enum') assert.ok(field.values!.includes(value as string), `${name}.${key}=${String(value)} is one of ${field.values!.join(', ')}`);
      if (field.kind === 'string') assert.ok(typeof value === 'string' && value.length > 0 && value.length <= field.max!, `${name}.${key} is a short string`);
    }
  }

  it('emits only registry events, in the registry shape, with no price, email or product id', () => {
    const base: RcEvent = {
      id: 'evt-unit-0003',
      type: 'INITIAL_PURCHASE',
      environment: 'production',
      occurredAt: new Date(NOW),
      appUserIds: ['17'],
      transferredFrom: [],
      transferredTo: [],
      cancelReason: null,
      expirationReason: null,
      productId: APPLE,
      store: 'APP_STORE',
      entitlementIds: ['studio_plus'],
    };
    for (const name of SERVER_EVENTS) assert.ok(isEventName(name), name);
    const types = ['INITIAL_PURCHASE', 'NON_RENEWING_PURCHASE', 'RENEWAL', 'CANCELLATION', 'EXPIRATION', 'UNCANCELLATION', 'TRANSFER'];
    const reasons = [null, 'UNSUBSCRIBE', 'BILLING_ERROR', 'CUSTOMER_SUPPORT', 'DEVELOPER_INITIATED', 'PRICE_INCREASE', 'UNKNOWN', 'SUBSCRIPTION_PAUSED'];
    for (const type of types)
      for (const store of ['APP_STORE', 'MAC_APP_STORE', 'PLAY_STORE', 'RC_BILLING', 'STRIPE'])
        for (const reason of reasons) {
          const event = serverEventFor({ ...base, type, store, cancelReason: reason, expirationReason: reason });
          assert.ok(event !== null, `${type} ${store}`);
          assertInRegistry(event.name, event.properties);
          const text = JSON.stringify(event.properties);
          assert.ok(!text.includes(APPLE) && !text.includes('@') && !text.includes('79.99'), text);
        }

    assert.deepEqual(serverEventFor({ ...base, type: 'RENEWAL', store: 'PLAY_STORE' }), {
      name: 'subscription_renewed',
      properties: { plan_id: 'studio_plus', store: 'play_store', provider: 'revenuecat', period: 'annual' },
    });
    assert.deepEqual(serverEventFor({ ...base, type: 'INITIAL_PURCHASE', store: 'RC_BILLING' })?.properties.store, 'web');
    // A refund is a cancellation with reason `refund`; purchase_refunded is for physical orders.
    assert.deepEqual(serverEventFor({ ...base, type: 'CANCELLATION', cancelReason: 'CUSTOMER_SUPPORT' }), {
      name: 'subscription_cancelled',
      properties: { plan_id: 'studio_plus', store: 'app_store', provider: 'revenuecat', reason: 'refund' },
    });
    assert.equal(serverEventFor({ ...base, type: 'EXPIRATION', expirationReason: 'BILLING_ERROR' })?.properties.reason, 'billing_error');
    assert.equal(serverEventFor({ ...base, type: 'CANCELLATION' })?.properties.reason, undefined);
    // Stores the registry has no name for send nothing.
    for (const store of ['PROMOTIONAL', 'AMAZON', 'TEST_STORE', null]) assert.equal(serverEventFor({ ...base, store }), null, String(store));
    assert.equal(serverEventFor({ ...base, type: 'BILLING_ISSUE' }), null);
  });

  it('never lets a throwing onServerEvent reach the caller', () => {
    const previous = configureServerHooks({
      onServerEvent: () => {
        throw new Error('reporter down');
      },
    });
    try {
      assert.doesNotThrow(() =>
        emitServerEvent({ name: 'subscription_renewed', distinctId: '17', properties: { plan_id: 'studio_plus' }, eventId: 'evt-unit-0002', timestamp: new Date(NOW) }),
      );
    } finally {
      configureServerHooks(previous);
    }
  });
});

describe('RevenueCat auth and env', () => {
  // Made-up values, built in parts so no token- or key-shaped literal sits in the source.
  const HEADER = 'Bearer ' + 'atelier-unit-test-webhook-header-0123456789';

  it('accepts only the exact header', () => {
    assert.ok(authHeaderMatches(HEADER, HEADER));
    assert.ok(!authHeaderMatches(`${HEADER} `, HEADER));
    assert.ok(!authHeaderMatches(HEADER.slice(0, -1), HEADER));
    assert.ok(!authHeaderMatches('', HEADER));
    assert.ok(!authHeaderMatches(null, HEADER));
    assert.ok(!authHeaderMatches(HEADER, ''));
  });

  it('is unconfigured with nothing set, invalid half set or with a public key', () => {
    assert.equal(readRevenueCatEnv({}).status, 'unconfigured');
    assert.equal(readRevenueCatEnv({ REVENUECAT_WEBHOOK_AUTH_HEADER: HEADER }).status, 'invalid');
    assert.equal(readRevenueCatEnv({ REVENUECAT_WEBHOOK_AUTH_HEADER: 'short', REVENUECAT_SECRET_API_KEY: 'sk_unit' }).status, 'invalid');
    assert.equal(readRevenueCatEnv({ REVENUECAT_WEBHOOK_AUTH_HEADER: HEADER, REVENUECAT_SECRET_API_KEY: 'appl' + '_publicSdkKey' }).status, 'invalid');
    assert.equal(readRevenueCatEnv({ REVENUECAT_WEBHOOK_AUTH_HEADER: HEADER, REVENUECAT_SECRET_API_KEY: 'sk_unit', REVENUECAT_ALLOW_SANDBOX: 'yes' }).status, 'invalid');
  });

  it('allows sandbox outside production by default, and never in production unless asked', () => {
    const base = { REVENUECAT_WEBHOOK_AUTH_HEADER: HEADER, REVENUECAT_SECRET_API_KEY: 'sk_unit' };
    const read = (extra: Record<string, string>) => {
      const env = readRevenueCatEnv({ ...base, ...extra });
      assert.equal(env.status, 'configured');
      return env.status === 'configured' && env.allowSandbox;
    };
    assert.equal(read({ NODE_ENV: 'development' }), true);
    assert.equal(read({ NODE_ENV: 'production' }), false);
    assert.equal(read({ NODE_ENV: 'production', REVENUECAT_ALLOW_SANDBOX: 'true' }), true);
    assert.equal(read({ NODE_ENV: 'development', REVENUECAT_ALLOW_SANDBOX: 'false' }), false);
  });

  it('reads a subscriber with the secret key and reports failures without the body', async () => {
    const seen: { url: string; auth: string | null }[] = [];
    const ok = async (url: string, init: RequestInit) => {
      seen.push({ url, auth: new Headers(init.headers).get('authorization') });
      return Response.json({ subscriber: { subscriptions: {} } });
    };
    assert.deepEqual(await fetchSubscriber('17', 'sk_unit', ok), { subscriptions: {} });
    assert.deepEqual(seen, [{ url: `${REVENUECAT_API}/subscribers/17`, auth: 'Bearer sk_unit' }]);
    const failing = async () => new Response('{"message":"leaky detail sk_unit"}', { status: 500 });
    await assert.rejects(fetchSubscriber('17', 'sk_unit', failing), (error: Error) => error.name === 'RevenueCatApiError' && !error.message.includes('leaky'));
    const down = async () => {
      throw new TypeError('fetch failed');
    };
    await assert.rejects(fetchSubscriber('17', 'sk_unit', down), /did not answer/);
  });
});

describe('the client contract', () => {
  // packages/entitlements/src/contract.ts is what the apps parse; a state or
  // store only one side knows makes the client reject the whole answer.
  it('has the same states, stores and environments as the server', () => {
    assert.deepEqual([...ENTITLEMENT_STATES], [...CLIENT_STATES]);
    assert.deepEqual([...STORES], [...CLIENT_STORES]);
    assert.deepEqual([...RC_ENVIRONMENTS], ['sandbox', 'production']);
  });
});
