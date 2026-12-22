type Vec3 = readonly [number, number, number];
type Pose = { point: Vec3; ms: number };
export type RoomPoseAdjustment = 'pass' | 'hold' | 'rebase' | 'uncertain';
const zero: Vec3 = [0, 0, 0];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const length = (v: Vec3) => Math.hypot(...v);

// Deliberately above walking pace, with a noise margin. Treat long gaps as a
// tracking recovery (handled separately), never infer a recenter across them.
const plausible = (a: Pose, b: Pose) => length(subtract(a.point, b.point)) <= 0.1 + Math.min(b.ms - a.ms, 60) * 0.003;
const continuityWindowMs = 180;
const confirmingFrames = 3;

/** Maps Viro's tracker coordinates into the render frame established at
 * placement. Suppress one-frame spikes and rebase only a sustained, abrupt
 * coordinate jump. The camera and any new hit use the same translation. */
export function createRoomPoseContinuity() {
  let offset = zero;
  let good: Pose | undefined;
  let earlier: Pose | undefined;
  let suspect: { since: number; last: Pose; count: number } | undefined;
  const toRender = (point: Vec3) => add(point, offset);
  const toTracker = (point: Vec3) => subtract(point, offset);
  const result = (point: Vec3, adjustment: RoomPoseAdjustment) => ({ point, adjustment });
  function accept(pose: Pose) {
    earlier = good;
    good = pose;
    suspect = undefined;
    return result(toRender(pose.point), 'pass');
  }
  return {
    toRender,
    toTracker,
    reset() {
      good = undefined;
      earlier = undefined;
      suspect = undefined;
      offset = zero;
    },
    sample(point: Vec3, ms: number) {
      const next = { point, ms };
      if (!point.every(Number.isFinite) || !Number.isFinite(ms)) {
        return result(toRender(good?.point ?? zero), 'uncertain');
      }
      if (!good) return accept(next);
      if (ms <= good.ms) return result(toRender(good.point), 'hold');
      const elapsed = ms - good.ms;
      if (!suspect && elapsed > continuityWindowMs) {
        const compatible = plausible(good, next);
        earlier = undefined;
        good = undefined;
        const accepted = accept(next);
        // The user may have moved while the tracker was silent. Do not
        // estimate an origin correction across that gap or show a jump.
        return compatible ? accepted : result(accepted.point, 'uncertain');
      }
      if (plausible(good, next)) return accept(next);
      if (!suspect) {
        suspect = { since: ms, last: next, count: 1 };
      } else if (ms - suspect.since > continuityWindowMs || ms - suspect.last.ms > continuityWindowMs) {
        const held = toRender(good.point);
        // A burst of bad poses is not a coherent recenter. Resume through the
        // ordinary surface-checked recovery state starting on the next pose.
        earlier = undefined;
        good = undefined;
        suspect = undefined;
        return result(held, 'uncertain');
      } else {
        suspect.count = plausible(suspect.last, next) ? suspect.count + 1 : 1;
        suspect.last = next;
      }
      if (suspect.count < confirmingFrames) return result(toRender(good.point), 'hold');

      // Carry at most a brief interval of previously observed walking motion
      // over the recenter, rather than treating the entire jump as real travel.
      let prediction = zero;
      if (earlier && good.ms > earlier.ms && good.ms - earlier.ms <= continuityWindowMs) {
        const prev = subtract(good.point, earlier.point);
        const speed = length(prev) / (good.ms - earlier.ms);
        if (speed <= 0.0018) {
          const factor = Math.min(elapsed, 90) / (good.ms - earlier.ms);
          prediction = [prev[0] * factor, prev[1] * factor, prev[2] * factor];
        }
      }
      const continued = add(toRender(good.point), prediction);
      offset = subtract(continued, next.point);
      // Do not infer velocity across a coordinate change.
      earlier = undefined;
      good = next;
      suspect = undefined;
      return result(continued, 'rebase');
    },
  };
}
