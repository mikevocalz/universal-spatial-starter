// How many exports run at once, and how often one person may ask. CanvasKit
// renders synchronously on the server's event loop, and a high-resolution
// sheet holds about 60 MB of surface while it draws, so both are capped.
// The counts live in this process: no Redis (owner decision), so on a host
// with several instances each enforces its own share. That bounds memory per
// instance, which is the failure being prevented.

/** Renders at once in this process; the rest answer 429 and retry. */
const MAX_CONCURRENT = 2;
/** Exports per person per window. High resolution is the costly one. */
const PER_USER = { standard: 20, high: 6 } as const;
const WINDOW_MS = 60_000;

let running = 0;
const recent = new Map<string, number[]>();

export interface Admission {
  release(): void;
}

/** A slot to render in, or null when this person or the server is at the limit. */
export function admit(userId: string, resolution: 'standard' | 'high', now = Date.now()): Admission | null {
  const key = `${userId}:${resolution}`;
  const times = (recent.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= PER_USER[resolution] || running >= MAX_CONCURRENT) {
    recent.set(key, times);
    return null;
  }
  times.push(now);
  recent.set(key, times);
  // Forget people who have not exported in a window, so the map stays small.
  if (recent.size > 5000) for (const [k, v] of recent) if (v.every((t) => now - t >= WINDOW_MS)) recent.delete(k);
  running++;
  let released = false;
  return {
    release() {
      if (released) return;
      released = true;
      running--;
    },
  };
}
