import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layerKeys, layerTarget } from './SwatchCrossfade.types.ts';

test('at rest there is one settled layer', () => {
  assert.deepEqual(layerKeys('oak', null), ['oak']);
  assert.equal(layerTarget('oak', 'oak', null), 'settled');
});

test('during a change the new photo fades in over the old one', () => {
  assert.deepEqual(layerKeys('walnut', 'oak'), ['oak', 'walnut'], 'outgoing first, so it paints underneath');
  assert.equal(layerTarget('walnut', 'walnut', 'oak'), 'incoming');
  assert.equal(layerTarget('oak', 'walnut', 'oak'), 'settled');
});

test('changing back to the same key does not stack a layer on itself', () => {
  assert.deepEqual(layerKeys('oak', 'oak'), ['oak']);
});
