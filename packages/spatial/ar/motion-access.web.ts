type Sensor = { requestPermission?: () => Promise<string> };
let motionGrant: Promise<boolean> | undefined;
let entry: { at: number; permission: Promise<boolean> } | undefined;

export function ensureMotionAccess() {
  if (motionGrant) return motionGrant;
  const motion = globalThis.DeviceMotionEvent as Sensor | undefined;
  const orientation = globalThis.DeviceOrientationEvent as Sensor | undefined;
  if (!motion) return Promise.resolve(false);
  // Safari requires both calls in the original gesture. Orientation is optional.
  void orientation?.requestPermission?.().catch(() => undefined);
  motionGrant = motion.requestPermission
    ? motion.requestPermission().then(result => result === 'granted').catch(() => false)
    : Promise.resolve(true);
  void motionGrant.then(granted => { if (!granted) motionGrant = undefined; });
  return motionGrant;
}

export function enterFromXrLink() {
  entry = { at: performance.now(), permission: ensureMotionAccess() };
}

export function recentEntryPermission() {
  return entry && performance.now() - entry.at < 30_000 ? entry.permission : undefined;
}
