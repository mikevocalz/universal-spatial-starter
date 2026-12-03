import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEPLOYMENT_MARKER_KEY, DeploymentMismatchError, claimDeployment, claimDeploymentOnInit, type MarkerStore } from './claim.ts';

function memoryStore(): MarkerStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    async get<T>(key: string) {
      return (data.get(key) as T | undefined) ?? null;
    },
    async set(key: string, value: unknown) {
      data.set(key, structuredClone(value));
    },
  };
}

const atelier = { slug: 'atelier', industry: 'furniture' } as const;
const lunch = { slug: 'lunch-counter', industry: 'restaurant' } as const;

test('the first business to start claims the database and keeps it', async () => {
  const store = memoryStore();
  assert.equal(await claimDeployment(store, atelier, new Date('2026-12-03T00:00:00Z')), 'claimed');
  assert.deepEqual(store.data.get(DEPLOYMENT_MARKER_KEY), { slug: 'atelier', industry: 'furniture', claimedAt: '2026-12-03T00:00:00.000Z' });
  assert.equal(await claimDeployment(store, atelier), 'confirmed');
});

test('another business refuses to start against the database, and the marker is unchanged', async () => {
  const store = memoryStore();
  await claimDeployment(store, atelier);
  const before = structuredClone(store.data.get(DEPLOYMENT_MARKER_KEY));
  await assert.rejects(claimDeployment(store, lunch), (error: unknown) => error instanceof DeploymentMismatchError && /belongs to business "atelier", but BUSINESS_SLUG is "lunch-counter"/.test(error.message));
  assert.deepEqual(store.data.get(DEPLOYMENT_MARKER_KEY), before);
});

test('the same business may change industry without losing its claim date', async () => {
  const store = memoryStore();
  await claimDeployment(store, atelier, new Date('2026-12-01T00:00:00Z'));
  assert.equal(await claimDeployment(store, { slug: 'atelier', industry: 'wholesale' }), 'confirmed');
  assert.deepEqual(store.data.get(DEPLOYMENT_MARKER_KEY), { slug: 'atelier', industry: 'wholesale', claimedAt: '2026-12-01T00:00:00.000Z' });
});

test('a racing claim by another business is detected after the write', async () => {
  const store = memoryStore();
  const racing: MarkerStore = {
    get: store.get,
    async set(key, value) {
      await store.set(key, value);
      await store.set(key, { slug: 'atelier', industry: 'furniture', claimedAt: 'x' });
    },
  };
  await assert.rejects(claimDeployment(racing, lunch), DeploymentMismatchError);
});

test('a malformed marker stops the start instead of being overwritten', async () => {
  const store = memoryStore();
  store.data.set(DEPLOYMENT_MARKER_KEY, 'atelier');
  await assert.rejects(claimDeployment(store, atelier), /malformed/);
});

test('on init, an unmigrated database is skipped with a warning; a mismatch still throws', async () => {
  const warnings: string[] = [];
  const missing: MarkerStore = {
    async get() {
      throw Object.assign(new Error('Failed query'), { cause: { code: '42P01' } });
    },
    async set() {},
  };
  await claimDeploymentOnInit(missing, atelier, { warn: (message) => warnings.push(message) });
  assert.match(warnings.join(), /has not claimed this database yet/);
  const store = memoryStore();
  await claimDeployment(store, atelier);
  await assert.rejects(claimDeploymentOnInit(store, lunch, { warn() {} }), DeploymentMismatchError);
});
