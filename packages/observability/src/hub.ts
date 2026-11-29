// The SDK-free side of @acme/observability. Packages that report failures
// (@acme/ui, @acme/spatial, and the commerce packages later) import only
// this, never a Sentry SDK, so they stay light and work unchanged when Sentry
// is not configured. The runtime init modules under src/sentry/ register a
// sink here once the SDK is up.
import type { ObservabilityDomain } from './domains.ts';
import {
  hubState,
  setHubStatus,
  type CaptureRequest,
  type ContextValue,
  type ObservabilitySink,
  type ObservabilityStatus,
} from './hub-state.ts';

/** Flat diagnostic context for one failure: a stage, a backend, a count. Never payloads or personal data. */
export type DomainContext = Readonly<Record<string, ContextValue>>;
export type SpanAttributes = Readonly<Record<string, string | number | boolean | undefined>>;

const hub = hubState();

/** Captures waiting for the SDK while it loads. Older ones are dropped first. */
export const MAX_QUEUED_CAPTURES = 25;

export function getObservabilityStatus(): ObservabilityStatus {
  return hub.status;
}

export function subscribeObservabilityStatus(listener: () => void): () => void {
  hub.listeners.add(listener);
  return () => hub.listeners.delete(listener);
}

// ---------- used by the runtime init modules ----------

/** Registers the SDK, replays the tags, user and buffered captures, and marks the hub ready. */
export function registerObservabilitySink(sink: ObservabilitySink): void {
  hub.sink = sink;
  if (Object.keys(hub.tags).length > 0) sink.setTags({ ...hub.tags });
  if (hub.userId) sink.setUser(hub.userId);
  const queued = hub.queue;
  hub.queue = [];
  for (const request of queued) sink.capture(request);
  setHubStatus('ready');
}

/** Test-only: back to the initial state. */
export function resetObservabilityHubForTests(): void {
  hub.status = 'unconfigured';
  hub.sink = null;
  hub.queue = [];
  hub.tags = {};
  hub.userId = null;
  hub.listeners.clear();
  delete (globalThis as { __acmeObservabilityBoot?: unknown }).__acmeObservabilityBoot;
}

// ---------- public helpers ----------

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string') return new Error(error);
  return new Error('Non-Error value thrown');
}

/**
 * Reports a handled failure in one product domain. Tags the event with
 * `domain`, groups it per domain, and attaches `context` (scrubbed with the
 * rest of the event before it is sent).
 * A no-op when Sentry is unconfigured or failed to start; buffered while the
 * web SDK loads.
 *
 * Pass the stage that failed and the facts that explain it (`{ stage:
 * 'device', backend: 'webgpu' }`), never request or response bodies, URLs
 * with credentials, or anything that identifies a person.
 */
export function captureDomainError(domain: ObservabilityDomain, error: unknown, context: DomainContext = {}): void {
  enqueue(domain, error, context);
}

/**
 * Reports a render error an error boundary caught (web `error.tsx`; native
 * boundaries use Sentry's own wrapper). Pass the
 * boundary name and Next's `digest`, which links it to the server event.
 */
export function captureBoundaryError(error: unknown, context: { boundary: string; digest?: string }): void {
  enqueue(null, error, context);
}

function enqueue(domain: ObservabilityDomain | null, error: unknown, context: DomainContext) {
  if (hub.status === 'unconfigured' || hub.status === 'error') return;
  const request: CaptureRequest = {
    domain,
    error: toError(error),
    // Scrubbed by the SDK's beforeSend (src/sentry/hooks.ts) with the rest of
    // the event, so the scrubber stays out of the web first-load bundle.
    context: { ...context },
  };
  if (hub.sink) {
    hub.sink.capture(request);
    return;
  }
  hub.queue.push(request);
  if (hub.queue.length > MAX_QUEUED_CAPTURES) hub.queue.shift();
}

/**
 * Runs `callback` inside a span named `name`, with op `domain`. Works for
 * sync and async callbacks (the span ends when the promise settles). Without
 * a ready SDK it calls `callback` directly.
 */
export function withDomainSpan<T>(domain: ObservabilityDomain, name: string, callback: () => T, attributes: SpanAttributes = {}): T {
  const sink = hub.sink;
  if (!sink) return callback();
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined) clean[key] = value;
  }
  return sink.span(domain, name, clean, callback);
}

function setTags(tags: Record<string, string>) {
  Object.assign(hub.tags, tags);
  hub.sink?.setTags(tags);
}

/**
 * Tags later events with the current route. Pass a templated path
 * (`/products/[slug]`) where the router gives one; any query string is dropped.
 */
export function setObservabilityRoute(route: string): void {
  const path = route.split(/[?#]/)[0] || '/';
  if (hub.tags.route === path) return;
  setTags({ route: path });
}

/**
 * Tags later events with what this device supports. Keys become
 * `device.<key>` tags. Only pass capabilities the app already detects
 * (WebGPU support, foldable, headset, XR runtime), never identifiers.
 */
export function setDeviceCapabilities(capabilities: Readonly<Record<string, boolean | string | null | undefined>>): void {
  const tags: Record<string, string> = {};
  for (const [key, value] of Object.entries(capabilities)) {
    if (value === undefined || value === null) continue;
    tags[`device.${key}`] = String(value);
  }
  if (Object.keys(tags).length > 0) setTags(tags);
}

/**
 * Attaches the signed-in user's opaque id (the Better Auth user id) to later
 * events, or clears it with `null` on sign-out. No email, name or IP is ever
 * sent. Wired to Better Auth by the auth PR.
 */
export function setObservabilityUser(userId: string | null): void {
  hub.userId = userId;
  hub.sink?.setUser(userId);
}
