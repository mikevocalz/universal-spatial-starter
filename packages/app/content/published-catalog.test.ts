import assert from 'node:assert/strict';
import test from 'node:test';
import { publishedCategories, publishedProducts } from './published-catalog.ts';

const origin = 'https://shop.example/';

test('filters and sorts published products on the server before paging', async () => {
  const result = await publishedProducts(origin, { query: '  Keel & oak ', collection: 'Soft Forms', categoryId: 'dining', order: 'name-desc', offset: 12 }, async (input) => {
    const url = new URL(String(input));
    const params = url.searchParams;
    assert.equal(url.pathname, '/payload-api/products');
    assert.equal(params.get('where[_status][equals]'), 'published');
    assert.equal(params.get('draft'), 'false');
    assert.equal(params.get('where[collection][equals]'), 'Soft Forms');
    assert.equal(params.get('where[category][equals]'), 'dining');
    assert.equal(params.get('where[or][0][title][like]'), 'Keel & oak');
    assert.equal(params.get('sort'), '-title,id');
    assert.equal(params.get('page'), '2');
    return Response.json({ docs: [{ handle: 'keel' }], hasNextPage: false });
  });
  assert.deepEqual(result, { docs: [{ handle: 'keel' }], nextOffset: null });
});

test('distinguishes additional pages, an empty list, and a failed read', async () => {
  const read = (reply: Response) => publishedProducts(origin, {}, async () => reply);
  assert.equal((await read(Response.json({ docs: [{ handle: 'arc' }], hasNextPage: true }))).nextOffset, 12);
  assert.deepEqual(await read(Response.json({ docs: [], hasNextPage: false })), { docs: [], nextOffset: null });
  await assert.rejects(read(new Response(null, { status: 503 })));
  await assert.rejects(read(Response.json({})));
});

test('collects categories across published pages and removes duplicates', async () => {
  const categories = await publishedCategories(origin, async (input) => {
    const first = new URL(String(input)).searchParams.get('page') === '1';
    return Response.json({ docs: first ? [{ category: 'living' }] : [{ category: 'dining' }, { category: 'living' }], hasNextPage: first });
  });
  assert.deepEqual(categories, [{ id: 'dining', name: 'Dining' }, { id: 'living', name: 'Living' }]);
});

test('collection URLs preserve the authored name used by the product filter', async () => {
  const { publishedCollectionName } = await import('./published-catalog.ts');
  assert.equal(await publishedCollectionName(origin, 'indoor-outdoor', async () => Response.json({ docs: [{ collection: 'Indoor-Outdoor' }], hasNextPage: false })), 'Indoor-Outdoor');
});
