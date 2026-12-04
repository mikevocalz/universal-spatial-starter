import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEPLOYMENT_MARKER_KEY, DeploymentMismatchError, claimDeployment, claimDeploymentOnInit, readDeploymentMarker, reassignDeployment, type MarkerStore } from './claim.ts';

function memoryStore(): MarkerStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    async get() {
      return data.get(DEPLOYMENT_MARKER_KEY) ?? null;
    },
    async compareAndSet(expected, next) {
      const current = data.get(DEPLOYMENT_MARKER_KEY) ?? null;
      if (current !== expected) return false;
      data.set(DEPLOYMENT_MARKER_KEY, structuredClone(next));
      return true;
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

test('two initial readers cannot both claim a fresh database', async () => {
  const store = memoryStore();
  let arrivals = 0;
  let release!: () => void;
  const barrier = new Promise<void>((resolve) => { release = resolve; });
  const racing: MarkerStore = {
    async get() {
      const result = await store.get();
      if (++arrivals <= 2) {
        if (arrivals === 2) release();
        await barrier;
      }
      return result;
    },
    compareAndSet: store.compareAndSet,
  };
  const results = await Promise.allSettled([claimDeployment(racing, atelier), claimDeployment(racing, lunch)]);
  const winners = results.flatMap((result, i) => result.status === 'fulfilled' ? [i] : []);
  assert.equal(winners.length, 1);
  const loser = results[1 - winners[0]!];
  assert.ok(loser?.status === 'rejected' && loser.reason instanceof DeploymentMismatchError);
  assert.equal((await readDeploymentMarker(store))?.slug, [atelier, lunch][winners[0]!]?.slug);
});

test('a rename requires the current owner and does not overwrite a concurrent rename', async () => {
  const store = memoryStore();
  await claimDeployment(store, atelier);
  await assert.rejects(reassignDeployment(store, undefined, lunch), /must name the current owner/);
  const renamed = await Promise.allSettled([reassignDeployment(store, atelier.slug, lunch), reassignDeployment(store, atelier.slug, { ...atelier, slug: 'other' })]);
  assert.equal(renamed.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(renamed.filter((result) => result.status === 'rejected').length, 1);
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
    async compareAndSet() { throw new Error('invalid write'); },
  };
  await claimDeploymentOnInit(missing, atelier, { warn: (message) => warnings.push(message) });
  assert.match(warnings.join(), /has not claimed this database yet/);
  const store = memoryStore();
  await claimDeployment(store, atelier);
  await assert.rejects(claimDeploymentOnInit(store, lunch, { warn() {} }), DeploymentMismatchError);
});
