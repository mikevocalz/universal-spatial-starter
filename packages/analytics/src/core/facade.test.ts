import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveAnalyticsConfig } from './config.ts';
import { CONSENT_STORAGE_KEY, createConsentStore, memoryStorage } from './consent.ts';
import { createEngine } from './engine.ts';
import { IDENTITY_MARKER_KEY, createClientAnalytics } from './facade.ts';
import { createFakeDriver } from './fake-driver.test-util.ts';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup(options: { key?: string; consentRequired?: string; stored?: string; identified?: string; storage?: ReturnType<typeof memoryStorage> } = {}) {
  const storage = options.storage ?? memoryStorage();
  if (options.stored) void storage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ state: { consent: options.stored, decidedAt: null }, version: 1 }));
  if (options.identified) void storage.setItem(IDENTITY_MARKER_KEY, options.identified);
  const fake = createFakeDriver({ homepage_hero_design: 'editorial' });
  const warnings: string[] = [];
  let loads = 0;
  const analytics = createClientAnalytics({
    config: resolveAnalyticsConfig({ key: options.key ?? 'phc_test', consentRequired: options.consentRequired }),
    consent: createConsentStore(() => storage),
    load: async () => {
      loads += 1;
      return createEngine(fake.driver, { superProperties: {}, replay: true, warn: () => undefined });
    },
    warn: (m) => void warnings.push(m),
    identityStorage: () => storage,
  });
  return { analytics, fake, warnings, storage, loads: () => loads, status: () => analytics.statusStore.getState().status };
}

test('no key: unconfigured, one warning, no load, every call a no-op', async () => {
  const { analytics, warnings, loads, status } = setup({ key: '' });
  analytics.start();
  analytics.start();
  analytics.setConsent('granted');
  assert.equal(analytics.capture('showroom_viewed'), false);
  analytics.identify('usr_1');
  await tick();
  assert.equal(status(), 'unconfigured');
  assert.equal(loads(), 0);
  assert.equal(warnings.length, 1);
  assert.equal(analytics.flags.get('homepage_hero_design'), undefined);
});

test('a personal API key is refused', () => {
  const { analytics, status } = setup({ key: 'phx_secret' });
  analytics.start();
  assert.equal(status(), 'error');
});

test('consent unset (opt-in default): the SDK never loads and nothing is queued', async () => {
  const { analytics, loads, status, fake } = setup();
  analytics.start();
  analytics.route({ name: '/shop', path: '/shop' });
  assert.equal(analytics.capture('showroom_viewed'), false);
  await tick();
  assert.equal(status(), 'awaiting-consent');
  assert.equal(loads(), 0);
  assert.equal(fake.calls.length, 0);
});

test('consent denied: the SDK never loads', async () => {
  const { analytics, loads, status } = setup({ stored: 'denied' });
  analytics.start();
  await tick();
  assert.equal(status(), 'opted-out');
  assert.equal(loads(), 0);
});

test('granting consent loads once, opts in, then sends the current page and later events', async () => {
  const { analytics, loads, status, fake, storage } = setup();
  analytics.start();
  await tick();
  analytics.route({ name: '/showroom', path: '/showroom' });
  analytics.identify('usr_42');
  analytics.setConsent('granted');
  analytics.capture('showroom_viewed', { entry_point: 'tab' });
  await tick();
  assert.equal(status(), 'ready');
  assert.equal(loads(), 1);
  const methods = fake.calls.map((call) => call[0]);
  assert.ok(methods.indexOf('optIn') < methods.indexOf('screen'), 'opt in before anything is sent');
  assert.deepEqual(fake.named('identify'), [['identify', 'usr_42']]);
  assert.deepEqual(fake.named('screen'), [['screen', '/showroom', { path: '/showroom' }]]);
  assert.deepEqual(fake.named('capture'), [['capture', 'showroom_viewed', { entry_point: 'tab' }]]);
  assert.match((await storage.getItem(CONSENT_STORAGE_KEY)) ?? '', /"consent":"granted"/);
});

test('withdrawing consent opts out and stops sending', async () => {
  const { analytics, status, fake } = setup({ stored: 'granted' });
  analytics.start();
  await tick();
  assert.equal(status(), 'ready');
  analytics.setConsent('denied');
  assert.equal(analytics.capture('showroom_viewed'), false);
  analytics.route({ name: '/shop', path: '/shop' });
  assert.equal(status(), 'opted-out');
  assert.equal(fake.named('optOut').length, 1);
  assert.equal(fake.named('capture').length, 0);
  assert.equal(fake.named('screen').length, 0);
  assert.deepEqual(fake.named('setReplay').at(-1), ['setReplay', false]);
});

test('after withdrawal nothing that would make the SDK fetch flags reaches it', async () => {
  // posthog-react-native's optOut() does not stop /flags requests; the SDK
  // only fetches them on identify, group, person-property changes or an
  // explicit reload. The facade forwards none of those without consent.
  const { analytics, fake, status } = setup({ stored: 'granted' });
  await analytics.start();
  await tick();
  fake.loadFlags({});
  assert.equal(status(), 'ready');
  analytics.setConsent('denied');
  const before = fake.calls.length;
  analytics.identify('usr_2');
  analytics.reset();
  analytics.alias('usr_3');
  analytics.group('organization', 'org_1');
  assert.equal(analytics.flags.get('homepage_hero_design'), undefined);
  assert.equal(analytics.flags.loaded(), false);
  assert.deepEqual(fake.calls.slice(before), []);
});

test('start() resolves once stored consent has been read', async () => {
  const { analytics, status } = setup({ stored: 'denied' });
  const first = analytics.start();
  assert.equal(analytics.start(), first);
  await first;
  assert.equal(status(), 'opted-out');
});

test('with consent not required, unset counts as granted but denied still blocks', async () => {
  const optOut = setup({ consentRequired: 'false' });
  optOut.analytics.start();
  await tick();
  assert.equal(optOut.status(), 'ready');
  const denied = setup({ consentRequired: 'false', stored: 'denied' });
  denied.analytics.start();
  await tick();
  assert.equal(denied.loads(), 0);
});

test('server-only events are refused at runtime even if the types are bypassed', async () => {
  const { analytics, fake, warnings } = setup({ stored: 'granted' });
  analytics.start();
  await tick();
  const capture = analytics.capture as (event: string, properties?: object) => boolean;
  assert.equal(capture('purchase_completed', { order_id: 'o', revenue_minor: 100, currency: 'USD', item_count: 1, provider: 'stripe' }), false);
  assert.equal(capture('subscription_renewed', {}), false);
  assert.equal(fake.named('capture').length, 0);
  assert.equal(warnings.length, 2);
});

test('flags read through once loaded and with consent', async () => {
  const { analytics, fake } = setup({ stored: 'granted' });
  let notified = 0;
  analytics.flags.subscribe(() => void (notified += 1));
  assert.equal(analytics.flags.get('homepage_hero_design'), undefined);
  analytics.start();
  await tick();
  fake.loadFlags({});
  assert.equal(analytics.flags.loaded(), true);
  assert.equal(analytics.flags.get('homepage_hero_design'), 'editorial');
  assert.ok(notified >= 2);
  analytics.setConsent('denied');
  assert.equal(analytics.flags.get('homepage_hero_design'), undefined);
});

test('sensitive holds pause replay and release once', async () => {
  const { analytics, fake } = setup({ stored: 'granted' });
  analytics.start();
  await tick();
  const release = analytics.holdSensitive();
  release();
  release();
  assert.deepEqual(
    fake.named('setReplay').map((call) => call[1]).slice(-2),
    [false, true],
  );
});

test('stale identity: signed out at start while still identified from an earlier run resets once and forgets the marker', async () => {
  const { analytics, fake, storage } = setup({ stored: 'granted', identified: 'usr_old' });
  analytics.resetIfIdentified();
  analytics.start();
  await tick();
  assert.deepEqual(fake.named('reset'), [['reset']]);
  assert.equal(await storage.getItem(IDENTITY_MARKER_KEY), null);
  // A later sign-in identifies normally, with no second reset.
  analytics.identify('usr_new');
  assert.deepEqual(fake.named('reset'), [['reset']]);
  assert.deepEqual(fake.named('identify'), [['identify', 'usr_new']]);
  assert.equal(await storage.getItem(IDENTITY_MARKER_KEY), 'usr_new');
});

test('stale identity: an anonymous device is not reset, so its anonymous history stays', async () => {
  const { analytics, fake } = setup({ stored: 'granted' });
  analytics.resetIfIdentified();
  analytics.start();
  await tick();
  assert.deepEqual(fake.named('reset'), []);
});

test('stale identity: the check waits for consent, and resets when the SDK finally loads', async () => {
  const { analytics, fake, loads } = setup({ identified: 'usr_old' });
  analytics.start();
  analytics.resetIfIdentified();
  await tick();
  assert.equal(loads(), 0);
  analytics.setConsent('granted');
  await tick();
  assert.deepEqual(fake.named('reset'), [['reset']]);
});

test('stale identity: a different account at start resets before it identifies; the same account does not', async () => {
  const other = setup({ stored: 'granted', identified: 'usr_old' });
  other.analytics.identify('usr_new');
  other.analytics.start();
  await tick();
  assert.deepEqual(
    other.fake.calls.filter((call) => call[0] === 'reset' || call[0] === 'identify'),
    [['reset'], ['identify', 'usr_new']],
  );
  const same = setup({ stored: 'granted', identified: 'usr_1' });
  same.analytics.identify('usr_1');
  same.analytics.start();
  await tick();
  assert.deepEqual(same.fake.named('reset'), []);
});

test('stale identity: a sign-out this run clears the marker, and the check never overrides a newer call', async () => {
  const { analytics, fake, storage } = setup({ stored: 'granted' });
  analytics.start();
  await tick();
  analytics.identify('usr_1');
  assert.equal(await storage.getItem(IDENTITY_MARKER_KEY), 'usr_1');
  analytics.resetIfIdentified();
  assert.deepEqual(fake.named('reset'), [], 'an identify this run stands');
  analytics.reset();
  assert.equal(await storage.getItem(IDENTITY_MARKER_KEY), null);
});

test('stale identity: a sign-out while opted out is not lost; the next consented start resets', async () => {
  // Run 1: signed in with consent, then the person opts out and signs out.
  const first = setup({ stored: 'granted' });
  first.analytics.start();
  await tick();
  first.analytics.identify('usr_1');
  first.analytics.setConsent('denied');
  await tick();
  first.analytics.reset();
  await tick();
  // Opted out, so the reset never reached the SDK, and the marker still says usr_1.
  assert.deepEqual(first.fake.named('reset'), []);
  assert.equal(await first.storage.getItem(IDENTITY_MARKER_KEY), 'usr_1');
  // Run 2, same device: consent granted again, nobody signed in.
  const second = setup({ storage: first.storage });
  second.analytics.resetIfIdentified();
  second.analytics.start();
  second.analytics.setConsent('granted');
  await tick();
  assert.deepEqual(second.fake.named('reset'), [['reset']]);
  assert.equal(await second.storage.getItem(IDENTITY_MARKER_KEY), null);
  assert.deepEqual(second.fake.named('identify'), []);
});
