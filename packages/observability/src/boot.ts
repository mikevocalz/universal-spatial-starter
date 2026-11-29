// The browser boot's side of the hub, kept apart from hub-state.ts so that
// every route's first-load JS carries these few lines and not the hub. The
// boot runs before any hub exists, so it leaves its status on globalThis and
// hubState() starts from it. A hub that already exists is updated in place.
import type { HubState } from './hub-state.ts';

export type BootStatus = 'loading' | 'error';

// __acmeObservabilityBoot is read by hubState() when it creates the hub.
// hub-state.ts does not import this module, so the boot stays in the
// first-load chunk alone.
const realm = globalThis as typeof globalThis & { __acmeObservabilityBoot?: BootStatus; __acmeObservabilityHub?: HubState };

/** `loading`: a DSN is set and the SDK is on its way. `error`: the SDK chunk failed to load; anything buffered is dropped. */
export function setBootStatus(status: BootStatus): void {
  realm.__acmeObservabilityBoot = status;
  const hub = realm.__acmeObservabilityHub;
  if (!hub || hub.status === status || hub.status === 'ready') return;
  if (status === 'error') {
    hub.sink = null;
    hub.queue = [];
  }
  hub.status = status;
  for (const listener of hub.listeners) listener();
}
