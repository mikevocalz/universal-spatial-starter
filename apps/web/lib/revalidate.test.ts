import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isProductHandle, parseTags, secretMatches } from './revalidate.ts';

describe('revalidate route checks', () => {
  it('needs the shared secret, and refuses when none is configured', () => {
    assert.equal(secretMatches('s3cret', 's3cret'), true);
    assert.equal(secretMatches('s3cre', 's3cret'), false);
    assert.equal(secretMatches(null, 's3cret'), false);
    assert.equal(secretMatches('anything', undefined), false);
  });

  it('takes product and listing tags only', () => {
    assert.deepEqual(parseTags({ tags: ['product:arc-sofa', 'products', 'products'] }), ['product:arc-sofa', 'products']);
    assert.deepEqual(parseTags({ tags: ['product:Arc_Sofa.2', 'products'] }), ['product:Arc_Sofa.2', 'products']);
    assert.deepEqual(parseTags({ tags: ['product:../x', 'products'] }), ['products'], 'one bad tag does not drop the listing');
    assert.equal(parseTags({ tags: ['layout'] }), null);
    assert.equal(parseTags({ tags: [] }), null);
    assert.equal(parseTags({}), null);
  });

  it('takes page and collection tags', () => {
    assert.deepEqual(parseTags({ tags: ['page:home', 'page:collection-soft-forms', 'collection:soft-forms', 'collections'] }), ['page:home', 'page:collection-soft-forms', 'collection:soft-forms', 'collections']);
    assert.equal(parseTags({ tags: ['page:Home', 'page:../x', 'page:'] }), null);
  });

  it('builds product pages only for handle-shaped slugs', () => {
    assert.equal(isProductHandle('arc-sofa'), true);
    assert.equal(isProductHandle('../etc'), false);
    assert.equal(isProductHandle('x'.repeat(201)), false);
  });
});
