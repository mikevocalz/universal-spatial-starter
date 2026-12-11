import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRoomTrackingReport } from './room-tracking-report.ts';

const live = {
  state: 'Normal', confidence: 'Full', reason: 'None', metric: true, quality: 0.853,
  position: [120.56, 203.52, -345.43] as const, placement: 'visible' as const, originalPlanePresent: true, planes: 2,
};

test('report distinguishes metric pose motion, lost planes, app visibility and camera upload gaps', () => {
  const trace = createRoomTrackingReport(1000);
  trace.cameraIntrinsics(452, 452, 640, 480, true);
  trace.sample(1010, live);
  trace.background(1010);
  trace.sample(1045, { ...live, position: [120.81, 203.52, -345.43] });
  trace.background(1045);
  trace.sample(1300, {
    ...live, state: 'Limited', confidence: 'RotationOnly', reason: 'InsufficientFeatures', metric: false,
    placement: 'hidden', originalPlanePresent: false,
  });
  trace.background(1300);
  const raw = trace.export(1600, true);
  const report = JSON.parse(raw);
  assert.equal(report.frameCount, 3);
  assert.equal(report.backgroundUploads, 3);
  assert.equal(report.largestMetricStepCm, 25);
  assert.deepEqual(report.largestPlacedMetricStep, { cm: 25, atMs: 45, intervalMs: 35 });
  assert.equal(report.longestPoseGapMs, 300);
  assert.equal(report.longestBackgroundGapMs, 300);
  assert.equal(report.placedWithoutPlane, 1);
  assert.equal(report.reasonCounts.InsufficientFeatures, 1);
  assert.equal(report.confidenceCounts.Full, 2);
  assert.equal(report.rendererAborted, true);
  assert.equal(report.intrinsics.applied, true);
  assert.deepEqual(report.transitions.map((t: { model: string }) => t.model), ['visible', 'hidden']);
  assert.doesNotMatch(raw, /position|120\.56|203\.52|-345\.43/);
});

test('report transitions stay bounded in a long diagnostic session', () => {
  const trace = createRoomTrackingReport(0);
  for (let time = 1; time <= 99; time++) {
    trace.sample(time, { ...live, reason: time % 2 ? 'None' : 'InsufficientLight' });
  }
  const report = JSON.parse(trace.export(100, false));
  assert.equal(report.frameCount, 99);
  assert.equal(report.transitions.length, 24);
  assert.equal(report.transitions[0].ms, 76);
  assert.equal(report.transitions.at(-1).ms, 99);
});
