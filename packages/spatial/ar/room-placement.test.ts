import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlacedTracking, defaultRoomAim, findRoomAim, hasMetricRoomPose, matchesPlacedSurface, nearbyFloorHit, projectOntoPlane, roomAimPixels, roomModelScale, roomRenderSize } from './room-placement.ts';

test('expanding a detected floor does not move the chair sideways', () => {
  assert.deepEqual(projectOntoPlane([1, 0, -3], [4, 0.02, -7], [0, 1, 0]), [1, 0.02, -3]);
});

test('a refined wall depth preserves the point tapped along the wall', () => {
  assert.deepEqual(projectOntoPlane([2, 1, -3], [9, 2, -3.1], [0, 0, 1]), [2, 1, -3.1]);
});

test('the guide aims below the horizon for floor placement but stays centered for walls', () => {
  assert.deepEqual(roomAimPixels(390, 800, defaultRoomAim('floor')), [195, 544]);
  assert.deepEqual(roomAimPixels(390, 800, defaultRoomAim('wall')), [195, 400]);
  assert.deepEqual(roomAimPixels(1440, 900, defaultRoomAim('floor')), [720, 612]);
});

test('room XR caps the drawing buffer while keeping the same viewport proportions', () => {
  assert.deepEqual(roomRenderSize(390, 800, 3), { width: 585, height: 1200 });
  assert.deepEqual(roomRenderSize(1440, 900, 1), { width: 1440, height: 900 });
  assert.deepEqual(roomRenderSize(0, 0, 2), { width: 1, height: 1 });
});

test('floor placement finds a nearby patch without waiting for the default ray', () => {
  const center = defaultRoomAim('floor');
  const patch = findRoomAim('floor', center, ([x, y]) => x < 0.5 && y > 0.7);
  assert.deepEqual(patch, [0.38, 0.73]);
  assert.deepEqual(roomAimPixels(390, 800, patch!), [148.2, 584]);
  assert.equal(findRoomAim('floor', patch!, () => true), patch, 'keep the marked spot while usable');
  assert.equal(findRoomAim('floor', center, () => false), undefined, 'do not invent a floor');
  assert.equal(findRoomAim('wall', defaultRoomAim('wall'), ([x]) => x < 0.5), undefined);
});

test('dim and feature warnings can preserve a fully measured pose, never an unscaled one', () => {
  assert.equal(hasMetricRoomPose('normal', 'full'), true);
  assert.equal(hasMetricRoomPose('limited', 'full'), true);
  assert.equal(hasMetricRoomPose('limited', 'partial'), false);
  assert.equal(hasMetricRoomPose('normal', 'partial'), false);
  assert.equal(hasMetricRoomPose('unavailable', 'full'), false);
  assert.equal(hasMetricRoomPose('limited', 'unknown'), false);
  assert.equal(hasMetricRoomPose('normal', 'unknown'), false);
});

test('short tracking holds do not blink an already-placed piece', () => {
  const tracking = createPlacedTracking();
  tracking.placed(1000);
  assert.equal(tracking.update('held', 1050), 'holding');
  assert.equal(tracking.update('metric', 1150), 'live');
  assert.equal(tracking.update('held', 1200), 'holding');
  assert.equal(tracking.update('metric', 1240), 'live');
});

test('sustained loss pauses placement and isolated good frames do not show it', () => {
  const tracking = createPlacedTracking();
  tracking.placed(1000);
  assert.equal(tracking.update('held', 1300), 'paused');
  assert.equal(tracking.update('metric', 1330), 'paused');
  assert.equal(tracking.update('held', 1370), 'paused');
  assert.equal(tracking.update('metric', 1390), 'paused');
  assert.equal(tracking.update('metric', 1500), 'paused');
  assert.equal(tracking.update('metric', 1610), 'live');
});

test('unsafe poses hide immediately and camera silence resets recovery', () => {
  const tracking = createPlacedTracking();
  tracking.placed(1000);
  assert.equal(tracking.update('unsafe', 1010), 'paused');
  assert.equal(tracking.update('metric', 1030), 'paused');
  assert.equal(tracking.update('metric', 1410), 'paused');
  assert.equal(tracking.update('metric', 1530), 'paused');
  assert.equal(tracking.update('metric', 1630), 'live');
  assert.equal(tracking.update('metric', 2000), 'paused');
});

test('recovery waits for a compatible original surface as well as metric camera poses', () => {
  const tracking = createPlacedTracking();
  tracking.placed(1000);
  assert.equal(tracking.update('unsafe', 1050), 'paused');
  assert.equal(tracking.update('metric', 1070, () => false), 'paused');
  assert.equal(tracking.update('metric', 1310, () => false), 'paused');
  assert.equal(tracking.update('metric', 1320, () => true), 'paused');
  assert.equal(tracking.update('metric', 1480, () => false), 'paused');
  assert.equal(tracking.update('metric', 1500, () => true), 'paused');
  assert.equal(tracking.update('metric', 1720, () => true), 'live');
});

test('surface refinement can extend the floor but cannot recover against a shifted or tilted plane', () => {
  assert.equal(matchesPlacedSurface([1, 0, -2], [0, 1, 0], [3, 0.04, -4], [0, 1, 0]), true);
  assert.equal(matchesPlacedSurface([1, 0, -2], [0, 1, 0], [3, 0.2, -4], [0, 1, 0]), false);
  assert.equal(matchesPlacedSurface([1, 0, -2], [0, 1, 0], [1, 0, -2], [0, 0, 1]), false);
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
