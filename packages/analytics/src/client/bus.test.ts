// The bus holds module state, so these tests run in order in one file and
// attach exactly once.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveAnalyticsConfig } from '../core/config.ts';
import { CONSENT_STORAGE_KEY, createConsentStore, memoryStorage } from '../core/consent.ts';
import { createEngine } from '../core/engine.ts';
import { createClientAnalytics } from '../core/facade.ts';
import { createFakeDriver } from '../core/fake-driver.test-util.ts';
import { BUS_QUEUE_MAX, analytics, getSnapshot, holdSensitive, subscribe } from './bus.ts';
import { connect, snapshotOf } from './connect.ts';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function facade(options: { key?: string; consentRequired?: string; stored?: string } = {}) {
  const storage = memoryStorage();
  if (options.stored) void storage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ state: { consent: options.stored, decidedAt: null }, version: 1 }));
  const fake = createFakeDriver({ homepage_hero_design: 'editorial' });
  const config = resolveAnalyticsConfig({ key: options.key ?? 'phc_test', consentRequired: options.consentRequired });
  const instance = createClientAnalytics({
    config,
    consent: createConsentStore(() => storage),
    load: async () => createEngine(fake.driver, { superProperties: {}, replay: true, warn: () => undefined }),
    warn: () => undefined,
  });
  return { instance, config, fake };
}

test('the prompt shows only with a key, consent required and no answer yet', async () => {
  const cases = [
    [{}, true],
    [{ key: '' }, false],
    [{ key: 'phx_personal' }, false],
    [{ consentRequired: 'false' }, false],
    [{ stored: 'granted' }, false],
    [{ stored: 'denied' }, false],
  ] as const;
  for (const [options, expected] of cases) {
    const { instance, config } = facade(options);
    await instance.start();
    assert.equal(snapshotOf(instance, config).prompt, expected, JSON.stringify(options));
  }
});

test('before the runtime attaches: starting, no prompt, calls held, flags empty', () => {
  assert.deepEqual(getSnapshot(), { status: 'starting', consent: 'unset', prompt: false });
  assert.equal(analytics.capture('showroom_viewed'), false);
  assert.equal(analytics.flags.get('homepage_hero_design'), undefined);
  assert.equal(analytics.flags.loaded(), false);
  for (let i = 0; i < BUS_QUEUE_MAX + 20; i += 1) analytics.screen(`/held/${i}`);
});

test('attaching replays held calls in order under the stored consent, then forwards', async () => {
  const { instance, config, fake } = facade({ stored: 'granted' });
  const release = holdSensitive();
  let notified = 0;
  const unsubscribe = subscribe(() => void (notified += 1));
  await connect(instance, config);
  await tick();
  assert.equal(getSnapshot().status, 'ready');
  assert.equal(getSnapshot().consent, 'granted');
  assert.ok(notified > 0);
  // One capture and BUS_QUEUE_MAX - 1 screens fit; the rest were dropped.
  assert.equal(fake.named('capture').length, 1);
  assert.equal(fake.named('screen').length, BUS_QUEUE_MAX - 1);
  assert.equal(fake.named('screen')[0]?.[1], '/held/0');
  // The hold taken before attach pauses replay; releasing it resumes.
  assert.deepEqual(fake.named('setReplay').at(-1), ['setReplay', false]);
  release();
  release();
  assert.deepEqual(fake.named('setReplay').at(-1), ['setReplay', true]);
  assert.equal(analytics.capture('showroom_viewed'), true);
  assert.equal(fake.named('capture').length, 2);
  analytics.setConsent('denied');
  assert.equal(getSnapshot().status, 'opted-out');
  assert.equal(getSnapshot().consent, 'denied');
  assert.equal(analytics.capture('showroom_viewed'), false);
  unsubscribe();
});
