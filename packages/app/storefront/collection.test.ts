import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { CommerceError } from '@acme/commerce/storefront/client';
import type { Load } from '../content/load.ts';
import type { PageView } from '../content/model.ts';
import { collectionHandle, collectionPageSlug, readCollection, type CollectionSources } from './collection.ts';

const product = (handle: string, amount: number) => ({
  id: `prod_${handle}`,
  handle,
  title: handle,
  thumbnail: `https://cdn.atelier.test/${handle}.jpg`,
  images: [],
  options: [],
  variants: [{ id: `var_${handle}`, title: 'One', options: [], calculated_price: { calculated_amount: amount, currency_code: 'usd' } }],
  payload_product: null,
}) as unknown as StoreProductWithContent;

const PAGE: PageView = {
  title: 'Soft Forms',
  hero: { impact: 'high', heading: 'Soft Forms', body: 'Low, rounded upholstered pieces.', image: { kind: 'bundled', key: 'products/arc-sofa-lifestyle', alt: 'Arc sofa in a room' }, action: null },
  sections: [],
};

function sources(overrides: Partial<CollectionSources> = {}): CollectionSources {
  return {
    collection: async (handle) => (handle === 'soft-forms' ? { id: 'pcol_1', handle, title: 'Soft Forms' } as never : null),
    products: async () => ({ products: [product('arc-sofa', 3495), product('solace-swivel-chair', 1895)], count: 11 }),
    page: async (slug): Promise<Load<PageView>> => (slug === 'collection-soft-forms' ? { state: 'ready', value: PAGE } : { state: 'missing' }),
    ...overrides,
  };
}

describe('collection landing', () => {
  it('names handles and landing pages the way the seeds do', () => {
    assert.equal(collectionHandle('Soft Forms'), 'soft-forms');
    assert.equal(collectionHandle(' Dining Collection '), 'dining-collection');
    assert.equal(collectionPageSlug('soft-forms'), 'collection-soft-forms');
  });

  it('joins Medusa pieces and prices with the Payload hero and designer note', async () => {
    const load = await readCollection('soft-forms', sources(), 'web');
    assert.equal(load.state, 'ready');
    if (load.state !== 'ready') return;
    assert.equal(load.value.title, 'Soft Forms');
    assert.equal(load.value.pieceCount, 11, 'the count is Medusa’s, not the length of the first page');
    assert.equal(load.value.hero?.note, 'Low, rounded upholstered pieces.');
    assert.deepEqual(load.value.pieces.map((p) => [p.handle, p.priceFrom?.amount]), [['arc-sofa', 349500], ['solace-swivel-chair', 189500]]);
    assert.equal(load.value.pieces[0]!.image?.kind, 'remote');
  });

  it('keeps the pieces when Payload has no landing or does not answer', async () => {
    const missing = await readCollection('soft-forms', sources({ page: async () => ({ state: 'missing' }) }), 'web');
    assert.equal(missing.state === 'ready' && missing.value.hero, null);
    const thrown = await readCollection('soft-forms', sources({ page: async () => { throw new Error('down'); } }), 'web');
    assert.equal(thrown.state, 'ready');
  });

  it('tells not found, empty, error and offline apart', async () => {
    assert.deepEqual(await readCollection('nope', sources(), 'web'), { state: 'missing' });
    const empty = await readCollection('soft-forms', sources({ products: async () => ({ products: [], count: 0 }) }), 'web');
    assert.equal(empty.state === 'ready' && empty.value.pieces.length, 0);
    const down = sources({ collection: async () => { throw new CommerceError('unavailable', 'Bad gateway', 502); } });
    assert.deepEqual(await readCollection('soft-forms', down, 'web'), { state: 'error' });
    const unreachable = sources({ collection: async () => { throw new CommerceError('unavailable', 'Failed to fetch'); } });
    assert.deepEqual(await readCollection('soft-forms', unreachable, 'app'), { state: 'offline' }, 'the app reads an unreachable store as no connection');
    assert.deepEqual(await readCollection('soft-forms', unreachable, 'web'), { state: 'error' }, 'the web asks navigator.onLine instead');
    assert.deepEqual(await readCollection('soft-forms', sources({ online: () => false }), 'web'), { state: 'offline' });
  });
});
