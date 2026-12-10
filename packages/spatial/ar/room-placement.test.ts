import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasMetricRoomPose, nearbyFloorHit, projectOntoPlane, roomAimPoint, roomModelScale } from './room-placement.ts';

test('expanding a detected floor does not move the chair sideways', () => {
  assert.deepEqual(projectOntoPlane([1, 0, -3], [4, 0.02, -7], [0, 1, 0]), [1, 0.02, -3]);
});

test('a refined wall depth preserves the point tapped along the wall', () => {
  assert.deepEqual(projectOntoPlane([2, 1, -3], [9, 2, -3.1], [0, 0, 1]), [2, 1, -3.1]);
});

test('the guide aims below the horizon for floor placement but stays centered for walls', () => {
  assert.deepEqual(roomAimPoint(390, 800, 'floor'), [195, 544]);
  assert.deepEqual(roomAimPoint(390, 800, 'wall'), [195, 400]);
  assert.deepEqual(roomAimPoint(1440, 900, 'floor'), [720, 612]);
});

test('dim and feature warnings can preserve a fully measured pose, never an unscaled one', () => {
  assert.equal(hasMetricRoomPose('normal', 'full'), true);
  assert.equal(hasMetricRoomPose('limited', 'full'), true);
  assert.equal(hasMetricRoomPose('limited', 'partial'), false);
  assert.equal(hasMetricRoomPose('normal', 'partial'), false);
  assert.equal(hasMetricRoomPose('unavailable', 'full'), false);
  assert.equal(hasMetricRoomPose('limited', 'legacy'), false);
  assert.equal(hasMetricRoomPose('normal', 'legacy'), true);
});

test('the floor target excludes distant, upright, overhead and nearly eye-level surfaces', () => {
  assert.equal(nearbyFloorHit(1.3, [0, 0, -2], [0, 1, 0], 2.4), true);
  assert.equal(nearbyFloorHit(1.3, [0, 0, -9], [0, 1, 0], 9), false);
  assert.equal(nearbyFloorHit(1.3, [0, 0, -2], [0, 0, 1], 2.4), false);
  assert.equal(nearbyFloorHit(1.3, [0, 2.5, -2], [0, -1, 0], 2.4), false);
  assert.equal(nearbyFloorHit(1.3, [0, 1.1, -2], [0, 1, 0], 2.4), false);
  assert.equal(nearbyFloorHit(1.3, [NaN, 0, -2], [0, 1, 0], 2.4), false);
});

test('the published chair and sofa remain at their approved metre scale', () => {
  const chair = { width: 900, height: 720, depth: 850 };
  const sofa = { width: 2900, height: 700, depth: 1300 };
  assert.deepEqual(roomModelScale(1, chair, chair), { scale: 1, verified: true });
  assert.deepEqual(roomModelScale(1, sofa, sofa), { scale: 1, verified: true });
  assert.deepEqual(roomModelScale(2, { width: 450, height: 360, depth: 425 }, chair), { scale: 2, verified: true });
});

test('correct a consistent scale error without stretching a mismatched model', () => {
  const chair = { width: 900, height: 720, depth: 850 };
  assert.deepEqual(roomModelScale(0.1, chair, chair), { scale: 1, verified: true });
  assert.deepEqual(roomModelScale(1, { width: 90, height: 72, depth: 85 }, chair), { scale: 10, verified: true });
  assert.deepEqual(roomModelScale(1, { width: 90, height: 72, depth: 120 }, chair), { scale: 1, verified: false });
  assert.deepEqual(roomModelScale(0, chair, null), { scale: 1, verified: false });
});
