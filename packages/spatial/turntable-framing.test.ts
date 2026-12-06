import assert from 'node:assert/strict';
import { test } from 'node:test';
import { turntablePosition } from './turntable-framing.ts';

const origin = [0, 0, 0] as const;
const chair = { width: 860, height: 760, depth: 860 };

test('the Soft Forms chair gets a closer, vertically centered preview than the sofa', () => {
  const [, y, z] = turntablePosition(chair, 1, origin, origin);
  const sofa = turntablePosition({ width: 2900, height: 700, depth: 1300 }, 1, origin, origin);
  assert.equal(y, -0.38);
  assert.ok(Math.abs(z) < Math.abs(sofa[2]) && Math.abs(z) < 1.5);
});

test('keeps the rotating corners in view in both square and landscape stages', () => {
  const offset = [0.02, 0.1, -0.01] as const;
  const scale = 1.25;
  const [, y, z] = turntablePosition(chair, scale, offset, origin);
  for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 36) {
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const x = side * chair.width * scale / 2000 + offset[0];
      const depth = end * chair.depth * scale / 2000 + offset[2];
      const rotatedX = x * Math.cos(angle) + depth * Math.sin(angle);
      const cameraDepth = -z + x * Math.sin(angle) - depth * Math.cos(angle);
      assert.ok(Math.abs(rotatedX) / cameraDepth <= 0.84);
      for (const aspect of [1, 4 / 3]) {
        assert.ok(Math.abs(y + chair.height * scale / 1000) * aspect / cameraDepth <= 0.84);
      }
    }
  }
});

test('preserves the authored floor correction for a center-pivot chair', () => {
  const halfHeight = chair.height / 2000;
  const [, y] = turntablePosition(chair, 1, [0, halfHeight, 0], origin);
  assert.equal(y + halfHeight, 0);
});

test('keeps existing placement for legacy models and non-upright orientations', () => {
  assert.deepEqual(turntablePosition(undefined, 1, origin, origin), [0, -0.6, -3.5]);
  assert.deepEqual(turntablePosition(chair, 1, origin, [90, 0, 0]), [0, -0.6, -3.5]);
});
