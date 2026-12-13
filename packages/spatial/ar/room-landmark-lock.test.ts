import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRoomLandmarkLock } from './room-landmark-lock.ts';

type Vec3 = readonly [number, number, number];
const anchor: Vec3 = [0, 0, -1.5];
const identity = (p: Vec3) => p;
const staticPoints: Vec3[] = Array.from({ length: 16 }, (_, i) => [
  (i % 4) * 0.23 - 0.3, (i % 5) * 0.15, -1.1 - Math.floor(i / 4) * 0.25,
]);
function cloud(shift = 0, outliers = 0, idOffset = 0) {
  return {
    points: staticPoints.map(([x, y, z], i): Vec3 => [x + shift + (i < outliers ? 0.8 + i * 0.1 : 0), y, z]),
    identifiers: staticPoints.map((_, i) => i + idOffset),
  };
}

test('coherent centimetre-by-centimetre Viro map creep is removed while actual camera travel remains', () => {
  const lock = createRoomLandmarkLock();
  lock.sample(0, cloud(), anchor, identity);
  lock.sample(90, cloud(), anchor, identity);
  assert.equal(lock.stats().references, 16);
  for (let i = 0; i < 30; i++) lock.sample(180 + 90 * i, cloud(i * 0.005), anchor, identity);
  // The camera really walked 35 cm, and the metric map crept another 14.5 cm.
  const rendered = lock.toRender([0.495, 1.4, 0]);
  assert.ok(Math.abs(rendered[0] - 0.35) < 0.012, String(rendered[0]));
  assert.equal(rendered[1], 1.4);
  assert.equal(rendered[2], 0);
  assert.deepEqual(lock.toRender(lock.toBase(anchor)), anchor);
  assert.ok(lock.stats().updates > 20);
});

test('majority room features outweigh moving clutter, but unrelated IDs never move the table frame', () => {
  const lock = createRoomLandmarkLock();
  lock.sample(0, cloud(), anchor, identity);
  lock.sample(90, cloud(), anchor, identity);
  for (let i = 0; i < 16; i++) lock.sample(180 + 90 * i, cloud(0.12, 5), anchor, identity);
  const camera = lock.toRender([0.12, 1, 0]);
  assert.ok(Math.abs(camera[0]) <= 0.006);
  for (let i = 0; i < 10; i++) lock.sample(2000 + 90 * i, cloud(-0.18, 0, 200), anchor, identity);
  assert.deepEqual(lock.toRender([0.12, 1, 0]), camera);
  assert.equal(lock.stats().references, 16);
});

test('isolated and conflicting map changes, and tightly clustered points, do not establish a correction', () => {
  const lock = createRoomLandmarkLock();
  lock.sample(0, cloud(), anchor, identity);
  lock.sample(90, cloud(), anchor, identity);
  lock.sample(180, cloud(0.12), anchor, identity);
  lock.sample(270, cloud(0.12, 9), anchor, identity);
  lock.sample(360, cloud(), anchor, identity);
  assert.deepEqual(lock.toRender(anchor), anchor);
  assert.equal(lock.stats().updates, 0);
  const cluster = { ...cloud(), points: staticPoints.map(([x, y, z]): Vec3 => [x / 100, y / 100, z / 100 - 1.5]) };
  lock.reset();
  lock.sample(500, cluster, anchor, identity);
  lock.sample(590, cluster, anchor, identity);
  assert.equal(lock.stats().references, 0);
});

test('reacquiring after a pose jump keeps the applied correction until explicit new placement', () => {
  const lock = createRoomLandmarkLock();
  lock.sample(0, cloud(), anchor, identity);
  lock.sample(90, cloud(), anchor, identity);
  for (let i = 0; i < 14; i++) lock.sample(180 + 90 * i, cloud(-0.11), anchor, identity);
  const before = lock.toRender(anchor);
  lock.reacquire();
  assert.deepEqual(lock.toRender(anchor), before);
  lock.sample(2000, cloud(-0.03, 0, 50), anchor, identity);
  lock.sample(2090, cloud(-0.03, 0, 50), anchor, identity);
  assert.deepEqual(lock.toRender(anchor), before);
  lock.reset();
  assert.deepEqual(lock.toRender(anchor), anchor);
});
