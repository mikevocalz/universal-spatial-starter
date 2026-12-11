import type { RoomPoseAdjustment } from './room-pose-continuity';
import type { createRoomLandmarkLock } from './room-landmark-lock';

type Frame = Readonly<{
  state: string;
  confidence: string;
  reason: string;
  metric: boolean;
  quality: number;
  position: readonly [number, number, number];
  placement: 'scanning' | 'visible' | 'hidden';
  originalPlanePresent: boolean;
  planes: number;
}>;

const round = (value: number, digits = 0) => Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
const recordLimit = 24;

/** Preview-only field diagnostics. Keep one pose in memory for step length.
 * Export no images, coordinates, wall-clock times, identifiers or URLs. */
export function createRoomTrackingReport(start: number) {
  let last: { time: number; frame: Frame } | undefined;
  let lastBackground: number | undefined;
  let frameCount = 0;
  let backgroundUploads = 0;
  let longestPoseGap = 0;
  let longestBackgroundGap = 0;
  let placedWithoutPlane = 0;
  let largestMetricStep = 0;
  let placedMetricStep: { cm: number | null; atMs: number | null; intervalMs: number | null } | undefined;
  let largestPlacedMetricStep = 0;
  let intrinsics: { fx: number; fy: number; width: number; height: number; applied: boolean } | undefined;
  const reasonCounts: Record<string, number> = {};
  const confidenceCounts: Record<string, number> = {};
  const poseAdjustments = { hold: 0, rebase: 0, uncertain: 0 };
  const transitions: unknown[] = [];
  return {
    poseAdjustment(adjustment: RoomPoseAdjustment) {
      if (adjustment !== 'pass') poseAdjustments[adjustment]++;
    },
    cameraIntrinsics(fx: number, fy: number, width: number, height: number, applied: boolean) {
      intrinsics = { fx, fy, width, height, applied };
    },
    background(time: number) {
      backgroundUploads++;
      if (lastBackground !== undefined) longestBackgroundGap = Math.max(longestBackgroundGap, time - lastBackground);
      lastBackground = time;
    },
    sample(time: number, frame: Frame) {
      frameCount++;
      reasonCounts[frame.reason] = (reasonCounts[frame.reason] ?? 0) + 1;
      confidenceCounts[frame.confidence] = (confidenceCounts[frame.confidence] ?? 0) + 1;
      if (frame.placement !== 'scanning' && !frame.originalPlanePresent) placedWithoutPlane++;
      if (last) {
        const gap = time - last.time;
        longestPoseGap = Math.max(longestPoseGap, gap);
        if (frame.metric && last.frame.metric && gap > 0 && gap <= 200) {
          const step = Math.hypot(...frame.position.map((v, i) => v - last!.frame.position[i]!));
          if (Number.isFinite(step)) {
            largestMetricStep = Math.max(largestMetricStep, step);
            if (frame.placement !== 'scanning' && last.frame.placement !== 'scanning' && step > largestPlacedMetricStep) {
              largestPlacedMetricStep = step;
              placedMetricStep = { cm: round(step * 100, 1), atMs: round(time - start), intervalMs: round(gap) };
            }
          }
        }
      }
      if (!last || frame.state !== last.frame.state || frame.confidence !== last.frame.confidence
        || frame.reason !== last.frame.reason || frame.placement !== last.frame.placement
        || (frame.placement !== 'scanning' && frame.originalPlanePresent !== last.frame.originalPlanePresent)) {
        if (transitions.length === recordLimit) transitions.shift();
        transitions.push({
          ms: round(time - start), state: frame.state, confidence: frame.confidence, reason: frame.reason,
          quality: round(frame.quality, 2), model: frame.placement, originalPlane: frame.originalPlanePresent, planes: frame.planes,
        });
      }
      last = { time, frame };
    },
    export(time: number, rendererAborted: boolean, landmarkLock?: ReturnType<ReturnType<typeof createRoomLandmarkLock>['stats']>) {
      return JSON.stringify({
        report: 'Atelier Viro Web XR v1',
        durationMs: round(time - start), intrinsics, rendererAborted, landmarkLock,
        frameCount, backgroundUploads, placedWithoutPlane, reasonCounts, confidenceCounts, poseAdjustments,
        largestMetricStepCm: round(largestMetricStep * 100, 1),
        largestPlacedMetricStep: placedMetricStep,
        longestPoseGapMs: round(Math.max(longestPoseGap, last ? time - last.time : 0)),
        longestBackgroundGapMs: round(Math.max(longestBackgroundGap, lastBackground !== undefined ? time - lastBackground : 0)),
        transitions,
      });
    },
  };
}
