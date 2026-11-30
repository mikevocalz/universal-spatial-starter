import assert from 'node:assert/strict';
import test from 'node:test';
import { handleFromPath } from './product-path.ts';

test('only product-detail paths return a handle', () => {
  assert.equal(handleFromPath('/products/arc-sofa'), 'arc-sofa');
  assert.equal(handleFromPath('/products/arc-sofa/'), 'arc-sofa');
  assert.equal(handleFromPath('/products/arc-sofa/ar'), null);
  assert.equal(handleFromPath('/products/arc-sofa/configure'), null);
  assert.equal(handleFromPath('/products/Arc-Sofa'), null);
});
