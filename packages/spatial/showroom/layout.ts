// Where each piece stands in the immersive Showroom. Head-relative frame
// (viroreact-scene-composition §1): the user faces -Z, the floor is y = 0
// with a floor tracking origin. Pieces stand on an arc in front of the user,
// never behind, spaced so no two footprints touch.

/** Arc radius, metres: past arm's reach, close enough to read a sofa's seams. */
export const ARC_RADIUS_M = 2.6;
/** Widest arc, degrees either side of forward: inside the ±55° turn-your-head cone. */
export const MAX_HALF_ARC_DEG = 50;
/** Clear floor between neighbouring pieces, metres. */
export const GAP_M = 0.4;

export interface ArcSlot {
  readonly position: readonly [number, number, number];
  /** Yaw that turns the piece's front (+Z) toward the user. */
  readonly rotationY: number;
}

/**
 * Slots for pieces of the given widths (metres). The step between centres is
 * the angle that keeps neighbours `GAP_M` apart at `ARC_RADIUS_M`
 * (2·atan((w/2 + gap)/r), scene-composition §4.2). Pieces that do not fit
 * inside the arc are left out, widest last, rather than overlapped.
 */
export function arcSlots(widthsM: readonly number[]): ArcSlot[] {
  const steps = widthsM.slice(1).map((w, i) => {
    const pair = (widthsM[i]! + w) / 2;
    return (2 * Math.atan((pair / 2 + GAP_M) / ARC_RADIUS_M) * 180) / Math.PI;
  });
  const fit: number[] = [];
  let total = 0;
  for (let i = 0; i < steps.length; i++) {
    if (total + steps[i]! > MAX_HALF_ARC_DEG * 2) break;
    total += steps[i]!;
    fit.push(steps[i]!);
  }
  let angle = -total / 2;
  const angles = [angle, ...fit.map((s) => (angle += s))];
  return angles.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return { position: [Math.sin(rad) * ARC_RADIUS_M, 0, -Math.cos(rad) * ARC_RADIUS_M] as const, rotationY: -deg };
  });
}
