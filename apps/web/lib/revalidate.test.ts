import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseTags, secretMatches } from './revalidate.ts';

describe('revalidate route checks', () => {
  it('needs the shared secret, and refuses when none is configured', () => {
    assert.equal(secretMatches('s3cret', 's3cret'), true);
    assert.equal(secretMatches('s3cre', 's3cret'), false);
    assert.equal(secretMatches(null, 's3cret'), false);
    assert.equal(secretMatches('anything', undefined), false);
  });

  it('takes product and listing tags only', () => {
    assert.deepEqual(parseTags({ tags: ['product:arc-sofa', 'products', 'products'] }), ['product:arc-sofa', 'products']);
    assert.equal(parseTags({ tags: ['layout'] }), null);
    assert.equal(parseTags({ tags: ['product:../x'] }), null);
    assert.equal(parseTags({ tags: [] }), null);
    assert.equal(parseTags({}), null);
  });
});
