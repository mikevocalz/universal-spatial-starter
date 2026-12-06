import assert from 'node:assert/strict';
import { test } from 'node:test';
import { projectOntoPlane } from './room-placement.ts';

test('expanding a detected floor does not move the chair sideways', () => {
  assert.deepEqual(projectOntoPlane([1, 0, -3], [4, 0.02, -7], [0, 1, 0]), [1, 0.02, -3]);
});

test('a refined wall depth preserves the point tapped along the wall', () => {
  assert.deepEqual(projectOntoPlane([2, 1, -3], [9, 2, -3.1], [0, 0, 1]), [2, 1, -3.1]);
});
