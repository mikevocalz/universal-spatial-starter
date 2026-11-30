// AR tracking as a state machine, not a boolean (viroreact-comfort-safety-privacy §7).
// Inputs are ViroARScene's onTrackingUpdated pair; the numbers are
// ViroTrackingStateConstants and ViroARTrackingReasonConstants
// (@reactvision/react-viro dist/components/ViroConstants.d.ts).

export type TrackingPhase =
  | 'initializing'
  | 'relocalizing'
  | 'excessive-motion'
  | 'insufficient-features'
  | 'insufficient-light'
  | 'unavailable'
  | 'normal';

const TRACKING_UNAVAILABLE = 1;
const TRACKING_NORMAL = 3;
const REASON_EXCESSIVE_MOTION = 2;
const REASON_INSUFFICIENT_FEATURES = 3;
const REASON_INSUFFICIENT_LIGHT = 4;

/**
 * The phase for one tracking update. A limited state with no reason means
 * the session is still finding the room the first time, and re-finding it
 * after it has been normal once.
 */
export function trackingPhase(state: number, reason: number, everNormal: boolean): TrackingPhase {
  if (state === TRACKING_NORMAL) return 'normal';
  if (state === TRACKING_UNAVAILABLE) return 'unavailable';
  if (reason === REASON_EXCESSIVE_MOTION) return 'excessive-motion';
  if (reason === REASON_INSUFFICIENT_FEATURES) return 'insufficient-features';
  if (reason === REASON_INSUFFICIENT_LIGHT) return 'insufficient-light';
  return everNormal ? 'relocalizing' : 'initializing';
}

/**
 * The world plane a detected surface lies in, from its anchor's pose.
 * ARKit and ARCore give a plane anchor local +Y along the surface normal;
 * the euler triple is composed Z·Y·X. Same derivation as Viro's own
 * `dragSurfaceFromAnchor` (react-viro components/Studio/domain/dragConfiguration.ts).
 */
export function planeNormal(rotationDegrees: readonly [number, number, number]): [number, number, number] {
  const r = Math.PI / 180;
  const cx = Math.cos(rotationDegrees[0] * r);
  const sx = Math.sin(rotationDegrees[0] * r);
  const sy = Math.sin(rotationDegrees[1] * r);
  const cy = Math.cos(rotationDegrees[1] * r);
  const cz = Math.cos(rotationDegrees[2] * r);
  const sz = Math.sin(rotationDegrees[2] * r);
  return [sx * sy * cz - cx * sz, sx * sy * sz + cx * cz, sx * cy];
}

/** Distance across the floor between two world points, ignoring height, in metres. */
export function floorDistance(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  return Math.hypot(b[0] - a[0], b[2] - a[2]);
}
