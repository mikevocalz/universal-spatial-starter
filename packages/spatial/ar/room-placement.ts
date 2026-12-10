type Point = [number, number, number];

export type RoomDimensions = Readonly<{ width: number; height: number; depth: number }>;

export const FLOOR_AIM_FRACTION = 0.68;

/** In portrait, the centre ray often points at the wall or far side of the room. */
export function roomAimPoint(width: number, height: number, surface: 'floor' | 'wall'): [number, number] {
  return [width / 2, height * (surface === 'floor' ? FLOOR_AIM_FRACTION : 0.5)];
}

/** A light or low-feature warning can make Viro report Limited with full
 * metric confidence. Never place from a rotation-only or unscaled pose. */
export function hasMetricRoomPose(state: 'normal' | 'limited' | 'unavailable', confidence: 'full' | 'partial' | 'legacy') {
  return state !== 'unavailable' && (confidence === 'full' || (confidence === 'legacy' && state === 'normal'));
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
