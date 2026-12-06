import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchRankedPage } from './catalog-query-runtime.native.ts';

test('native search only joins identical in-flight requests and never caches live products', async () => {
  let release!: () => void;
  const response = { products: [], nextOffset: null, mode: 'meilisearch' as const };
  const first = fetchRankedPage('oak', '', 'relevance', 0, async () => {
    await new Promise<void>((resolve) => { release = resolve; });
    return response;
  });
  const same = fetchRankedPage('oak', '', 'relevance', 0, async () => assert.fail('parallel search was duplicated'));
  assert.strictEqual(same, first);
  await assert.rejects(fetchRankedPage('oak', 'other', 'relevance', 0, async () => { throw new Error('unavailable'); }), /unavailable/);
  await assert.doesNotReject(fetchRankedPage('oak', 'other', 'relevance', 0, async () => response));
  release();
  assert.deepEqual(await first, response);
  assert.notStrictEqual(fetchRankedPage('oak', '', 'relevance', 0, async () => response), first);
});
