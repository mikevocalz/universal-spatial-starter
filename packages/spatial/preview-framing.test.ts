import assert from 'node:assert/strict';
import test from 'node:test';
import { previewFraming } from './preview-framing.ts';

test('chairs and wide sofas fit the viewport at rest and throughout the orbit', () => {
  for (const width of [0.7, 2.4]) for (const aspect of [0.7, 1, 2.5]) for (const yaw of [0, 0.55, Math.PI / 2]) {
    const bounds = { minX: 0, maxX: width, minY: 0, maxY: 0.9, minZ: -0.5, maxZ: 0.5 };
    const pitch = 0.3;
    const { centre, distance, scale } = previewFraming(bounds, aspect, yaw, pitch);
    assert.deepEqual(centre, [width / 2, 0.45, 0]);
    let coverage = 0;
    for (const x of [-width / 2, width / 2]) for (const y of [-0.45, 0.45]) for (const z of [-0.5, 0.5]) {
      const right = Math.cos(yaw) * x + Math.sin(yaw) * z;
      const forward = -Math.sin(yaw) * x + Math.cos(yaw) * z;
      const up = Math.cos(pitch) * y - Math.sin(pitch) * forward;
      const depth = distance / scale - (Math.sin(pitch) * y + Math.cos(pitch) * forward);
      coverage = Math.max(coverage, Math.abs(right) / (depth * Math.min(1, aspect)), Math.abs(up) / (depth * Math.min(1, 1 / aspect)));
    }
    assert.ok(Math.abs(coverage - 0.84) < 0.001);
  }
});
