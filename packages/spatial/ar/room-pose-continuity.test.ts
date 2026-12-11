import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRoomPoseContinuity } from './room-pose-continuity.ts';

test('Viro camera retains normal sideways motion without modifying the map', () => {
  const camera = createRoomPoseContinuity();
  for (let i = 0; i < 20; i++) {
    const raw = [i * 0.04, 1.4, -0.5] as const;
    assert.deepEqual(camera.sample(raw, 1000 + i * 33), { point: raw, adjustment: 'pass' });
  }
});

test('an isolated 35.5 cm full-confidence spike does not move the rendered camera', () => {
  const camera = createRoomPoseContinuity();
  camera.sample([0, 1.4, 0], 1000);
  assert.deepEqual(camera.sample([0.355, 1.4, 0], 1056), { point: [0, 1.4, 0], adjustment: 'hold' });
  assert.deepEqual(camera.sample([0.05, 1.4, 0], 1100), { point: [0.05, 1.4, 0], adjustment: 'pass' });
  assert.deepEqual(camera.toRender([1, 0, -2]), [1, 0, -2]);
});

test('a coherent 35.5 cm recenter preserves the table frame and subsequent camera travel', () => {
  const camera = createRoomPoseContinuity();
  const table = [0.5, 0, -2] as const;
  camera.sample([0, 1.4, 0], 1000);
  assert.equal(camera.sample([0.355, 1.4, 0], 1033).adjustment, 'hold');
  assert.equal(camera.sample([0.36, 1.4, 0], 1066).adjustment, 'hold');
  assert.deepEqual(camera.sample([0.365, 1.4, 0], 1099), { point: [0, 1.4, 0], adjustment: 'rebase' });
  const next = camera.sample([0.405, 1.4, 0], 1132);
  assert.equal(next.adjustment, 'pass');
  assert.ok(Math.abs(next.point[0] - 0.04) < 1e-9);
  assert.deepEqual(camera.toRender(camera.toTracker(table)), table);
  camera.reset();
  assert.deepEqual(camera.toRender(table), table);
});

test('a long gap or inconsistent series does not establish a new map transform', () => {
  const camera = createRoomPoseContinuity();
  camera.sample([0, 1.4, 0], 1000);
  assert.equal(camera.sample([0.7, 1.4, 0], 1300).adjustment, 'uncertain', 'surface recovery owns long gaps');
  assert.equal(camera.sample([1.8, 1.4, 0], 1333).adjustment, 'hold');
  assert.equal(camera.sample([-0.8, 1.4, 0], 1390).adjustment, 'hold');
  assert.equal(camera.sample([1.6, 1.4, 0], 1440).adjustment, 'hold');
  assert.equal(camera.sample([-0.6, 1.4, 0], 1490).adjustment, 'hold');
  assert.equal(camera.sample([1.7, 1.4, 0], 1530).adjustment, 'uncertain');
  assert.deepEqual(camera.toRender([1, 0, -2]), [1, 0, -2]);
});
