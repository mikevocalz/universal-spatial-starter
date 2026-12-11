type Vec3 = readonly [number, number, number];
type Points = ReadonlyMap<number, Vec3>;
type Cloud = { points: readonly Vec3[]; identifiers: readonly number[] };
const zero: Vec3 = [0, 0, 0];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const delta = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const magnitude = (p: Vec3) => Math.hypot(...p);
const minimumMatches = 8;
const maximumReferences = 64;
const sampleIntervalMs = 80;
const inlierRadius = 0.055;
const maxStepPerMs = 0.00025;

function median(values: number[]) {
  values.sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  return values.length % 2 ? values[middle]! : (values[middle - 1]! + values[middle]!) / 2;
}

function medianTranslation(points: readonly Vec3[]): Vec3 {
  return [median(points.map(p => p[0])), median(points.map(p => p[1])), median(points.map(p => p[2]))];
}

function spread(points: readonly Vec3[]) {
  const xs = points.map(p => p[0]);
  const zs = points.map(p => p[2]);
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
}

function fit(reference: Points, current: Points) {
  const pairs = [];
  for (const [id, point] of reference) {
    const next = current.get(id);
    if (next) pairs.push({ point, translation: delta(point, next) });
  }
  const matched = pairs.length;
  if (matched < minimumMatches) return { matched };
  const estimate = medianTranslation(pairs.map(pair => pair.translation));
  const inliers = pairs.filter(pair => magnitude(delta(pair.translation, estimate)) <= inlierRadius);
  if (inliers.length < Math.max(minimumMatches, Math.ceil(matched * 0.65))
    || spread(inliers.map(pair => pair.point)) < 0.5) return { matched };
  return { matched, estimate: medianTranslation(inliers.map(pair => pair.translation)) };
}

/** A floor plane has no fixed in-plane origin. Use the nearby Viro map
 * landmarks with stable IDs as a reference for coherent translation drift.
 * Never move the table, use an unrelated set of IDs, or estimate a correction
 * from a single moving feature. The renderer gets a bounded camera offset. */
export function createRoomLandmarkLock() {
  let correction = zero;
  let reference: Points | undefined;
  let seed: Points | undefined;
  let pending: Vec3 | undefined;
  let lastSample = -Infinity;
  let samples = 0;
  let bestMatches = 0;
  let updates = 0;
  let maxCorrection = 0;

  function reacquire() {
    reference = undefined;
    seed = undefined;
    pending = undefined;
    lastSample = -Infinity;
  }
  return {
    reset() {
      correction = zero;
      samples = 0;
      bestMatches = 0;
      updates = 0;
      maxCorrection = 0;
      reacquire();
    },
    // An independently detected abrupt recenter invalidates this feature set.
    // Seed a new one in the preserved frame without dropping its last offset.
    reacquire,
    toRender: (point: Vec3) => add(point, correction),
    toBase: (point: Vec3) => delta(point, correction),
    stats: () => ({
      samples, references: reference?.size ?? 0, bestMatches, updates,
      maxCorrectionCm: Math.round(maxCorrection * 1000) / 10,
    }),
    sample(now: number, cloud: Cloud, anchor: Vec3, toBase: (point: Vec3) => Vec3) {
      const elapsed = now - lastSample;
      if (elapsed < sampleIntervalMs) return;
      lastSample = now;
      samples++;
      if (elapsed > 350) pending = undefined;
      const current = new Map<number, Vec3>();
      for (let i = 0; i < cloud.identifiers.length; i++) {
        const id = cloud.identifiers[i]!;
        const raw = cloud.points[i];
        if (raw?.every(Number.isFinite) && Number.isSafeInteger(id)) current.set(id, toBase(raw));
      }
      if (!reference) {
        // Establish the original patch only after two samples agree in metric
        // space. Nearby room landmarks can help even on low-texture floors.
        const nearby = [...current].map(([id, point]) => ({ id, point, distance: magnitude(delta(add(point, correction), anchor)) }))
          .filter(p => p.distance <= 3.2).sort((a, b) => a.distance - b.distance).slice(0, maximumReferences);
        if (seed) {
          const initial = fit(seed, current);
          if (initial.estimate && magnitude(initial.estimate) <= 0.075 && elapsed <= 350) {
            reference = new Map([...seed].map(([id, point]) => [id, add(point, correction)]));
            seed = undefined;
            bestMatches = Math.max(bestMatches, initial.matched);
            return;
          }
        }
        seed = nearby.length >= minimumMatches && spread(nearby.map(p => p.point)) >= 0.5
          ? new Map(nearby.map(({ id, point }) => [id, point])) : undefined;
        return;
      }
      const supported = fit(reference, current);
      bestMatches = Math.max(bestMatches, supported.matched);
      const target = supported.estimate;
      // If the old map isn't supported, keep the last correction. No snap
      // back to zero, and no silent binding to a different part of the room.
      if (!target || magnitude(target) > 0.65 || magnitude(delta(target, correction)) > 0.30) {
        pending = undefined;
        return;
      }
      const confirmed = pending && magnitude(delta(pending, target)) <= 0.04;
      pending = target;
      if (!confirmed) return;
      const displacement = delta(target, correction);
      const remaining = magnitude(displacement);
      if (remaining < 0.006) return;
      const dt = Math.min(elapsed, 120);
      const gain = Math.min(1 - Math.exp(-dt / 200), maxStepPerMs * dt / remaining);
      correction = add(correction, [displacement[0] * gain, displacement[1] * gain, displacement[2] * gain]);
      updates++;
      maxCorrection = Math.max(maxCorrection, magnitude(correction));
    },
  };
}
