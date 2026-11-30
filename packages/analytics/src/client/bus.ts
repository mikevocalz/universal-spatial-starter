// The only part of client analytics that every web route loads up front: a
// proxy that holds calls until the runtime attaches, and the snapshot the
// hooks read. The runtime (config, consent store, facade) arrives in a lazy
// chunk after hydration and the SDK only after consent, so keep this file
// small: it counts against every route's first-load budget.
import type { ConsentState } from '../core/consent.ts';
import type { AnalyticsStatus, ClientAnalytics, FlagReader } from '../core/types.ts';

export interface BusSnapshot {
  /** `starting` until the runtime has read the stored consent. */
  readonly status: AnalyticsStatus | 'starting';
  readonly consent: ConsentState;
  /** Whether to show the first-visit consent prompt. */
  readonly prompt: boolean;
}

type Method = 'capture' | 'screen' | 'identify' | 'alias' | 'reset' | 'resetIfIdentified' | 'group' | 'setConsent';

/** What the runtime hands the bus once stored consent is read. */
export type BusRuntime = Pick<ClientAnalytics, Method> & {
  readonly flags: Pick<FlagReader, 'get' | 'loaded'>;
  /** The number of mounted sensitive screens; replay pauses while it is above zero. */
  holds(count: number): void;
};

/** Calls held until the runtime attaches. The runtime then applies its own consent rules to them. */
export const BUS_QUEUE_MAX = 100;

let runtime: BusRuntime | undefined;
let queue: [Method, unknown[]][] = [];
let holds = 0;
let snapshot: BusSnapshot = { status: 'starting', consent: 'unset', prompt: false };
const listeners = new Set<() => void>();

const forward =
  (method: Method) =>
  (...args: unknown[]): unknown => {
    if (runtime) return (runtime[method] as (...a: unknown[]) => unknown)(...args);
    if (queue.length < BUS_QUEUE_MAX) queue.push([method, args]);
    return false;
  };

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const getSnapshot = (): BusSnapshot => snapshot;

/** Runtime side: a new snapshot, or `undefined` to re-notify (flags changed). */
export function publish(next?: BusSnapshot): void {
  if (next) snapshot = next;
  for (const listener of listeners) listener();
}

/** The shared Analytics interface. Safe to call from anywhere, before or after the runtime loads. */
export const analytics = {
  capture: forward('capture'),
  screen: forward('screen'),
  identify: forward('identify'),
  alias: forward('alias'),
  reset: forward('reset'),
  resetIfIdentified: forward('resetIfIdentified'),
  group: forward('group'),
  setConsent: forward('setConsent'),
  flags: {
    get: (key: string) => runtime?.flags.get(key),
    loaded: () => runtime?.flags.loaded() ?? false,
    subscribe,
  },
} as ClientAnalytics;

/** Pause replay while a sensitive screen is mounted. Returns the release. */
export function holdSensitive(): () => void {
  // Count outside the call: `runtime?.holds(++holds)` would skip the
  // increment while the runtime is not attached.
  holds += 1;
  runtime?.holds(holds);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
    runtime?.holds(holds);
  };
}

/** Runtime side: start forwarding, and replay what was held, in order. */
export function attach(next: BusRuntime): void {
  runtime = next;
  next.holds(holds);
  const held = queue;
  queue = [];
  for (const [method, args] of held) forward(method)(...args);
}
