import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServerAnalytics, eventUuid, serverAnalyticsEnv, type PostHogNodeLike } from './server.ts';

function fakeClient() {
  const sent: Parameters<PostHogNodeLike['captureImmediate']>[0][] = [];
  const aliases: { distinctId: string; alias: string }[] = [];
  let fail = false;
  const client: PostHogNodeLike = {
    captureImmediate: async (message) => {
      if (fail) throw new Error('network');
      sent.push(message);
    },
    alias: (message) => void aliases.push(message),
    groupIdentify: () => undefined,
    getAllFlags: async () => ({ room_planner_discovery: 'tab_entry' }),
    flush: async () => undefined,
    shutdown: async () => undefined,
  };
  return { client, sent, aliases, failNext: (on: boolean) => void (fail = on) };
}

const purchase = { order_id: 'ord_1', revenue_minor: 7999, currency: 'USD', item_count: 1, provider: 'stripe' } as const;

test('unconfigured: no client, captures return false', async () => {
  const server = createServerAnalytics({ env: {}, warn: () => undefined });
  assert.equal(server.status, 'unconfigured');
  assert.equal(await server.forUser('usr_1', { consent: 'granted' }).capture('purchase_completed', purchase, { eventId: 'evt_1' }), false);
});

test('sends with a uuid derived from the event id and drops duplicates', async () => {
  const fake = fakeClient();
  const server = createServerAnalytics({ env: { key: 'phc_x' }, createClient: () => fake.client, warn: () => undefined });
  const user = server.forUser('usr_1', { consent: 'granted' });
  assert.equal(await user.capture('purchase_completed', purchase, { eventId: 'evt_1' }), true);
  assert.equal(await user.capture('purchase_completed', purchase, { eventId: 'evt_1' }), false);
  assert.equal(fake.sent.length, 1);
  assert.equal(fake.sent[0]?.uuid, eventUuid('evt_1'));
  assert.match(eventUuid('evt_1'), /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(eventUuid('evt_1'), eventUuid('evt_2'));
  assert.equal(fake.sent[0]?.properties.revenue_minor, 7999);
  assert.ok('app_env' in (fake.sent[0]?.properties ?? {}));
});

test('a failed send releases the event id so a webhook retry can send it', async () => {
  const fake = fakeClient();
  const server = createServerAnalytics({ env: { key: 'phc_x' }, createClient: () => fake.client, warn: () => undefined });
  const user = server.forUser('usr_1', { consent: 'granted' });
  fake.failNext(true);
  await assert.rejects(user.capture('purchase_refunded', { order_id: 'o', refund_minor: 1, currency: 'USD', provider: 'stripe', full_refund: true }, { eventId: 'evt_9' }));
  fake.failNext(false);
  assert.equal(await user.capture('purchase_refunded', { order_id: 'o', refund_minor: 1, currency: 'USD', provider: 'stripe', full_refund: true }, { eventId: 'evt_9' }), true);
});

test('respects the person\'s consent and the registry', async () => {
  const fake = fakeClient();
  const server = createServerAnalytics({ env: { key: 'phc_x' }, createClient: () => fake.client, warn: () => undefined });
  assert.equal(await server.forUser('usr_1', { consent: 'denied' }).capture('purchase_completed', purchase, { eventId: 'evt_a' }), false);
  assert.equal(await server.forUser('usr_1', { consent: 'unset' }).capture('purchase_completed', purchase, { eventId: 'evt_b' }), false);
  const user = server.forUser('usr_1', { consent: 'granted' });
  const loose = user.capture as (e: string, p: object, o: { eventId: string }) => Promise<boolean>;
  assert.equal(await loose('made_up', {}, { eventId: 'evt_c' }), false);
  assert.equal(await loose('purchase_completed', { order_id: 'o' }, { eventId: 'evt_d' }), false);
  assert.equal(await user.capture('purchase_completed', purchase, { eventId: '  ' }), false);
  assert.equal(fake.sent.length, 0);
});

test('identify links the anonymous id to the user id; flags load per person', async () => {
  const fake = fakeClient();
  const server = createServerAnalytics({ env: { key: 'phc_x' }, createClient: () => fake.client, warn: () => undefined });
  const scope = server.forUser('anon_1', { consent: 'granted' });
  scope.identify('ada@example.com');
  scope.identify('usr_7');
  assert.deepEqual(fake.aliases, [{ distinctId: 'usr_7', alias: 'anon_1' }]);
  assert.equal(scope.flags.get('room_planner_discovery'), undefined);
  await scope.loadFlags();
  assert.equal(scope.flags.get('room_planner_discovery'), 'tab_entry');
});

test('POSTHOG_SERVER_KEY and POSTHOG_SERVER_HOST select a server-only project', () => {
  assert.deepEqual(
    serverAnalyticsEnv({ POSTHOG_SERVER_KEY: ' server-key ', POSTHOG_SERVER_HOST: 'https://eu.i.posthog.com', NEXT_PUBLIC_POSTHOG_KEY: 'public-key', NEXT_PUBLIC_POSTHOG_HOST: 'https://us.i.posthog.com' }),
    { key: 'server-key', host: 'https://eu.i.posthog.com', consentRequired: undefined, keySource: 'server' },
  );
  assert.equal(serverAnalyticsEnv({ POSTHOG_SERVER_KEY: 'server-key', NEXT_PUBLIC_POSTHOG_HOST: 'https://eu.i.posthog.com' }).host, 'https://eu.i.posthog.com');
  assert.deepEqual(serverAnalyticsEnv({ NEXT_PUBLIC_POSTHOG_KEY: 'public-key', NEXT_PUBLIC_ANALYTICS_CONSENT_REQUIRED: 'false' }), {
    key: 'public-key',
    host: undefined,
    consentRequired: 'false',
    keySource: 'shared',
  });
});

test('health says when verified events share the public key', async () => {
  const warnings: string[] = [];
  const keys: string[] = [];
  const fake = fakeClient();
  const shared = createServerAnalytics({
    env: serverAnalyticsEnv({ NEXT_PUBLIC_POSTHOG_KEY: 'public-key' }),
    createClient: (key) => (keys.push(key), fake.client),
    warn: (message) => void warnings.push(message),
  });
  assert.deepEqual(shared.health(), { status: 'configured', key: 'shared', verifiedEventsTrustworthy: false });
  assert.ok(warnings.some((message) => message.includes('POSTHOG_SERVER_KEY')));
  // Still usable: it sends, it just can't be trusted for revenue.
  assert.equal(await shared.forUser('usr_1', { consent: 'granted' }).capture('purchase_completed', purchase, { eventId: 'evt_shared' }), true);

  const own = createServerAnalytics({ env: serverAnalyticsEnv({ POSTHOG_SERVER_KEY: 'server-key', NEXT_PUBLIC_POSTHOG_KEY: 'public-key' }), createClient: (key) => (keys.push(key), fake.client), warn: () => undefined });
  assert.deepEqual(own.health(), { status: 'configured', key: 'server', verifiedEventsTrustworthy: true });
  assert.deepEqual(keys, ['public-key', 'server-key']);

  assert.deepEqual(createServerAnalytics({ env: {}, warn: () => undefined }).health(), { status: 'unconfigured', key: 'none', verifiedEventsTrustworthy: false });
});
