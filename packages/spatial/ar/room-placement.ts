type Point = [number, number, number];

/** A detected plane can grow sideways as more of the room comes into view.
 * Refine only the depth of the original tap against that same plane. */
export function projectOntoPlane(point: Point, center: Point, normal: Point): Point {
  const distance = (point[0] - center[0]) * normal[0] + (point[1] - center[1]) * normal[1] + (point[2] - center[2]) * normal[2];
  return [point[0] - distance * normal[0], point[1] - distance * normal[1], point[2] - distance * normal[2]];
}
