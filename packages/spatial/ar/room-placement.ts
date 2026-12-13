type Point = [number, number, number];

export type RoomDimensions = Readonly<{ width: number; height: number; depth: number }>;

export const FLOOR_AIM_FRACTION = 0.68;
export type RoomAimPoint = readonly [number, number];
const FLOOR_AIMS: readonly RoomAimPoint[] = [
  [0.5, FLOOR_AIM_FRACTION], [0.5, 0.78], [0.38, 0.73], [0.62, 0.73],
  [0.5, 0.58], [0.38, 0.63], [0.62, 0.63],
];
const WALL_AIM: RoomAimPoint = [0.5, 0.5];

export function defaultRoomAim(surface: 'floor' | 'wall'): RoomAimPoint {
  return surface === 'floor' ? FLOOR_AIMS[0]! : WALL_AIM;
}

export function roomAimPixels(width: number, height: number, point: RoomAimPoint): [number, number] {
  return [width * point[0], height * point[1]];
}

/** The live camera and WASM tracker share the phone's frame budget. Keep the
 * canvas sharp without shading nine pixels for every CSS pixel on a 3x phone. */
export function roomRenderSize(width: number, height: number, devicePixelRatio: number) {
  const dpr = Math.min(1.5, Math.max(1, devicePixelRatio || 1));
  return {
    width: Math.max(1, Math.round(width * dpr)),
    height: Math.max(1, Math.round(height * dpr)),
  };
}

/** Try the shown target first, then look for a small visible patch around it.
 * The caller draws exactly the selected point and validates it again on tap. */
export function findRoomAim(surface: 'floor' | 'wall', current: RoomAimPoint, hasSurface: (point: RoomAimPoint) => boolean) {
  if (hasSurface(current)) return current;
  if (surface === 'floor') return FLOOR_AIMS.find(point => point !== current && hasSurface(point));
}

/** A light or low-feature warning can make Viro report Limited with full
 * metric confidence. Never place from a rotation-only or unscaled pose. */
export function hasMetricRoomPose(state: 'normal' | 'limited' | 'unavailable', confidence: 'full' | 'partial' | 'unknown') {
  return state !== 'unavailable' && confidence === 'full';
}

export const ROOM_POSE_MAX_AGE_MS = 250;
const ROOM_HOLD_MS = 300;
const ROOM_RECOVERY_MS = 220;
export type RoomPose = 'metric' | 'held' | 'unsafe';
export type PlacedTracking = 'live' | 'holding' | 'paused';

/** Viro holds position on rotation-only frames. Keep the anchor visible
 * through a brief hold, but never display a pose in an unscaled world. */
export function createPlacedTracking() {
  let phase: PlacedTracking = 'paused';
  let lastMetric = -Infinity;
  let recoveryStart: number | undefined;
  return {
    placed(now: number) {
      phase = 'live';
      lastMetric = now;
      recoveryStart = undefined;
    },
    update(pose: RoomPose, now: number, canRecover: () => boolean = () => true): PlacedTracking {
      if (pose === 'metric') {
        // Silence (a suspended tab or camera) also breaks recovery continuity.
        if (now - lastMetric > ROOM_HOLD_MS) {
          phase = 'paused';
          recoveryStart = undefined;
        }
        lastMetric = now;
        if (phase !== 'paused') return phase = 'live';
        if (!canRecover()) {
          recoveryStart = undefined;
          return phase;
        }
        recoveryStart ??= now;
        if (now - recoveryStart >= ROOM_RECOVERY_MS) return phase = 'live';
      } else {
        recoveryStart = undefined;
        phase = pose === 'unsafe' || phase === 'paused' || now - lastMetric >= ROOM_HOLD_MS
          ? 'paused' : 'holding';
      }
      return phase;
    },
  };
}

/** Proximity to the original plane is a recovery check, not a new placement.
 * A plane may grow or move its center in-plane without moving the furniture. */
export function matchesPlacedSurface(position: Point, oldNormal: Point, center: Point, normal: Point) {
  const alignment = oldNormal[0] * normal[0] + oldNormal[1] * normal[1] + oldNormal[2] * normal[2];
  const gap = Math.abs((position[0] - center[0]) * normal[0] + (position[1] - center[1]) * normal[1] + (position[2] - center[2]) * normal[2]);
  return alignment >= 0.98 && gap <= 0.08;
}

/** Do not count a distant ray through the room, or a nearly eye-level surface,
 * as a useful furniture placement. The caller also checks the detected extent. */
export function nearbyFloorHit(cameraY: number, position: Point, normal: Point, distance: number) {
  return [...position, ...normal, cameraY, distance].every(Number.isFinite)
    && normal[1] >= 0.93 && cameraY - position[1] >= 0.35 && distance >= 0.25 && distance <= 6;
}

/** Use catalog measurements to correct a uniform unit error, never stretch
 * an asset to fit unrelated proportions. Correctly authored assets stay at
 * their exact approved scale (including ones intentionally exported non-1:1). */
export function roomModelScale(authored: number, bounds?: RoomDimensions, dimensions?: RoomDimensions | null) {
  const scale = Number.isFinite(authored) && authored > 0 ? authored : 1;
  const axes = ['width', 'height', 'depth'] as const;
  if (!bounds || !dimensions || !axes.every(axis =>
    Number.isFinite(bounds[axis]) && bounds[axis] > 0 && Number.isFinite(dimensions[axis]) && dimensions[axis] > 0
  )) return { scale, verified: false };
  const matches = (candidate: number) => axes.every(axis =>
    Math.abs(bounds[axis] * candidate - dimensions[axis]) / dimensions[axis] <= 0.02
  );
  if (matches(scale)) return { scale, verified: true };
  const ratios = axes.map(axis => dimensions[axis] / bounds[axis]).sort((a, b) => a - b);
  const candidate = ratios[1]!;
  // Product bounds are rounded to a millimetre; very tiny boxes cannot
  // establish the same precision and need an asset-authoring correction.
  if (Math.min(bounds.width, bounds.height, bounds.depth) >= 20 && matches(candidate)) {
    return { scale: candidate, verified: true };
  }
  return { scale, verified: false };
}

/** A detected plane can grow sideways as more of the room comes into view.
 * Refine only the depth of the original tap against that same plane. */
export function projectOntoPlane(point: Point, center: Point, normal: Point): Point {
  const distance = (point[0] - center[0]) * normal[0] + (point[1] - center[1]) * normal[1] + (point[2] - center[2]) * normal[2];
  return [point[0] - distance * normal[0], point[1] - distance * normal[1], point[2] - distance * normal[2]];
}
