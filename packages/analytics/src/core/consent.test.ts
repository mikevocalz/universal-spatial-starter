import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONSENT_STORAGE_KEY, createConsentStore, memoryStorage, parseConsentRecord, type StateStorage } from './consent.ts';
import { createStore } from './store.ts';

test('the store notifies with next and previous state, and skips no-op updates', () => {
  const store = createStore({ a: 1, b: 'x' });
  const seen: [number, number][] = [];
  const unsubscribe = store.subscribe((next, prev) => void seen.push([next.a, prev.a]));
  store.setState({ a: 2 });
  store.setState((s) => ({ a: s.a + 1 }));
  store.setState({ a: 3, b: 'x' });
  unsubscribe();
  store.setState({ a: 9 });
  assert.deepEqual(seen, [[2, 1], [3, 2]]);
  assert.equal(store.getState().a, 9);
});

test('consent persists in the zustand persist format, so earlier choices carry over', () => {
  const storage = memoryStorage();
  void storage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ state: { consent: 'denied', decidedAt: '2026-11-01T00:00:00.000Z' }, version: 1 }));
  const store = createConsentStore(() => storage);
  assert.equal(store.getState().consent, 'unset');
  assert.equal(store.persist.hasHydrated(), false);
  void store.persist.rehydrate();
  assert.equal(store.getState().consent, 'denied');
  assert.equal(store.getState().decidedAt, '2026-11-01T00:00:00.000Z');
  store.getState().setConsent('granted');
  const saved = JSON.parse(storage.getItem(CONSENT_STORAGE_KEY) as string);
  assert.equal(saved.version, 1);
  assert.equal(saved.state.consent, 'granted');
  assert.equal(typeof saved.state.decidedAt, 'string');
});

test('anything unreadable reads as unset, never granted', () => {
  for (const raw of [null, '', 'not json', 'null', '{}', '{"state":{"consent":"yes"}}', '{"state":{"consent":true}}']) {
    assert.equal(parseConsentRecord(raw), null, String(raw));
  }
  const throwing: StateStorage = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => undefined,
  };
  const store = createConsentStore(() => throwing);
  void store.persist.rehydrate();
  assert.equal(store.getState().consent, 'unset');
  store.getState().setConsent('denied');
  assert.equal(store.getState().consent, 'denied');
});

test('async storage hydrates when the read resolves', async () => {
  const storage: StateStorage = {
    getItem: async () => JSON.stringify({ state: { consent: 'granted', decidedAt: null }, version: 1 }),
    setItem: () => undefined,
    removeItem: () => undefined,
  };
  const store = createConsentStore(() => storage);
  await store.persist.rehydrate();
  assert.equal(store.getState().consent, 'granted');
  assert.equal(store.persist.hasHydrated(), true);
});
