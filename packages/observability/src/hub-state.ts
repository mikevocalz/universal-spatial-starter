// The hub's state, shared through globalThis, and the status changes the
// runtime init modules make. The browser boot does not import this: it uses
// src/boot.ts, so a page that never reports anything never loads the hub.
import type { BootStatus } from './boot.ts';
import type { ObservabilityDomain } from './domains.ts';

/**
 * - `unconfigured`: no DSN for this runtime. Every helper is a no-op.
 * - `loading`: a DSN is set and the SDK is being loaded (web loads it after
 *   the page has loaded). Captures are buffered and sent once it is ready.
 * - `ready`: Sentry is initialised.
 * - `error`: the SDK failed to initialise. Every helper is a no-op.
 */
export type ObservabilityStatus = 'unconfigured' | 'loading' | 'ready' | 'error';

export type ContextValue = string | number | boolean | null | undefined;

export interface CaptureRequest {
  /** null for an error an error boundary caught (captureBoundaryError). */
  domain: ObservabilityDomain | null;
  error: Error;
  context: Record<string, ContextValue>;
}

/** What a runtime's Sentry SDK provides. src/sentry/sink.ts builds one from either SDK. */
export interface ObservabilitySink {
  capture(request: CaptureRequest): void;
  span<T>(domain: ObservabilityDomain, name: string, attributes: Record<string, string | number | boolean>, callback: () => T): T;
  setTags(tags: Record<string, string>): void;
  setUser(id: string | null): void;
}

export interface HubState {
  status: ObservabilityStatus;
  sink: ObservabilitySink | null;
  queue: CaptureRequest[];
  tags: Record<string, string>;
  userId: string | null;
  listeners: Set<() => void>;
}

// One hub per JS realm, even if a bundler ends up with two copies of this
// module (a symlinked workspace package resolved twice).
const realm = globalThis as typeof globalThis & { __acmeObservabilityHub?: HubState; __acmeObservabilityBoot?: BootStatus };

export function hubState(): HubState {
  return (realm.__acmeObservabilityHub ??= {
    // The browser boot (src/sentry/next-client.ts) may have run first.
    status: realm.__acmeObservabilityBoot ?? 'unconfigured',
    sink: null,
    queue: [],
    tags: {},
    userId: null,
    listeners: new Set(),
  });
}

export function setHubStatus(status: ObservabilityStatus): void {
  const hub = hubState();
  if (hub.status === status) return;
  hub.status = status;
  for (const listener of hub.listeners) listener();
}

/** Called by an init module that found a DSN and is loading the SDK. */
export function markObservabilityLoading(): void {
  if (hubState().status === 'unconfigured') setHubStatus('loading');
}

/** Called by an init module with no DSN, or after a failed init. Drops anything buffered. */
export function markObservabilityUnavailable(status: 'unconfigured' | 'error'): void {
  const hub = hubState();
  hub.sink = null;
  hub.queue = [];
  setHubStatus(status);
}
