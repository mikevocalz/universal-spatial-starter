import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createModelCheckpointStore } from './modelUploadCheckpointStore.ts';
import type { ModelUploadCheckpoint } from './resumableModelUpload.ts';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

function browserLocks() {
  const held = new Set<string>();
  return async (key: string, take: (acquired: boolean) => Promise<boolean>) => {
    if (held.has(key)) return take(false);
    held.add(key);
    try { return await take(true); } finally { held.delete(key); }
  };
}

const scope = 'atelier:upload:advisor-1:product:9';
const checkpoint: ModelUploadCheckpoint = { name: 'chair.glb', title: 'Chair', digest: '1'.repeat(64), token: 'x.' + 't'.repeat(43), size: 32, next: 0, expires: 200, finishing: false };

test('a fresh tab reads the acknowledged checkpoint under the same account/product lock', async () => {
  const storage = memory();
  const lock = browserLocks();
  const first = createModelCheckpointStore({ scope, storage, lock, now: () => 100 });
  const resumed = createModelCheckpointStore({ scope, storage, lock, now: () => 100 });
  const unrelated = createModelCheckpointStore({ scope: scope + ':different-model', storage, lock, now: () => 100 });
  await first.exclusively(async () => {
    first.write({ ...checkpoint, next: 1 });
    assert.equal(await resumed.exclusively(async () => assert.fail('Must not use another tab’s transfer')), false);
    assert.deepEqual(unrelated.read(), {});
  });
  assert.equal(await resumed.exclusively(async actual => {
    assert.equal(actual.checkpoint?.next, 1);
    resumed.write();
  }), true);
  assert.deepEqual(first.read(), {});
});

test('existing tab storage migrates under lock only and newer shared state wins', async () => {
  const storage = memory(), tabStorage = memory(), lock = browserLocks();
  tabStorage.setItem(scope, JSON.stringify(checkpoint));
  const store = createModelCheckpointStore({ scope, storage, tabStorage, lock, now: () => 100 });
  assert.deepEqual(store.read().checkpoint, checkpoint);
  assert.equal(storage.getItem(scope), null);
  await store.exclusively(async actual => assert.deepEqual(actual.checkpoint, checkpoint));
  assert.equal(tabStorage.getItem(scope), null);

  tabStorage.setItem(scope, JSON.stringify(checkpoint));
  await store.exclusively(async () => store.write({ ...checkpoint, next: 1 }));
  await store.exclusively(async actual => {
    assert.equal(actual.checkpoint?.next, 1);
    store.write();
  });
  assert.deepEqual(store.read(), {});
});

test('expired parts are erased under lock, but uncertain completion is never silently replayed or forgotten', async () => {
  const storage = memory();
  const store = createModelCheckpointStore({ scope, storage, lock: browserLocks(), now: () => 201 });
  store.write(checkpoint);
  assert.deepEqual(store.read(), { expired: 'upload' });
  assert.notEqual(storage.getItem(scope), null);
  await store.exclusively(async actual => assert.deepEqual(actual, { expired: 'upload' }));
  assert.equal(storage.getItem(scope), null);

  const finishing = { ...checkpoint, finishing: true, next: 1 };
  store.write(finishing);
  await store.exclusively(async actual => assert.deepEqual(actual, { checkpoint: finishing, expired: 'save' }));
  assert.notEqual(storage.getItem(scope), null);
});

test('a browser without shared locking can retain the original isolated tab checkpoint', async () => {
  const firstTab = createModelCheckpointStore({ scope, storage: memory(), now: () => 100 });
  const secondTab = createModelCheckpointStore({ scope, storage: memory(), now: () => 100 });
  assert.equal(firstTab.durable, false);
  assert.equal(await firstTab.exclusively(async () => firstTab.write(checkpoint)), true);
  assert.deepEqual(firstTab.read().checkpoint, checkpoint);
  assert.deepEqual(secondTab.read(), {});
});
