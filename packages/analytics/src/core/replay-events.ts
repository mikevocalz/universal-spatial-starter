// posthog-js 1.455.4 sends session replay as `$snapshot` events through the
// same `before_send` hook as every other event
// (extensions/replay/external/lazy-loaded-session-recorder.js, _captureSnapshot).
// Their properties are `$snapshot_data` (a batch of rrweb events, full
// snapshots and DOM mutations gzipped to strings), `$snapshot_bytes`,
// `$session_id`, `$window_id`, `$lib`, `$lib_version` and `$snapshot_host`.
//
// The generic property scrubber would wreck that payload (it stops at depth 3
// and caps arrays and strings), so snapshots take their own path:
// - while the screen is sensitive the whole batch is dropped, so a frame
//   buffered just before replay stopped never leaves the device;
// - otherwise rrweb data passes through, and the only URLs rrweb carries in
//   the clear (the page href in Meta events, `$url_changed` and `$pageview`
//   custom events, and request names in the network plugin) are cut to origin,
//   path and campaign parameters, as page URLs are.
import { sanitizeEvent, sanitizeProperties, sanitizeUrl, type SanitizableEvent } from './sanitize.ts';

export const SNAPSHOT_EVENT = '$snapshot';

// rrweb EventType values (@rrweb/types).
const META = 4;
const CUSTOM = 5;
const PLUGIN = 6;

// Properties of a `$snapshot` event that are the recording itself or the SDK's
// ids for it; everything else on the event goes through the property scrubber.
const SNAPSHOT_KEYS = new Set([
  '$snapshot_data',
  '$snapshot_bytes',
  '$snapshot_host',
  '$session_id',
  '$window_id',
  '$lib',
  '$lib_version',
  'token',
  'distinct_id',
  '$device_id',
  '$anon_distinct_id',
  '$insert_id',
  '$user_id',
]);

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function scrubHref(value: unknown): string | undefined {
  return typeof value === 'string' ? sanitizeUrl(value) : undefined;
}

function withHref<T extends Json>(holder: T): T {
  if (!('href' in holder)) return holder;
  const href = scrubHref(holder.href);
  const next: Json = { ...holder };
  if (href === undefined) delete next.href;
  else next.href = href;
  return next as T;
}

function scrubRecordingEvent(event: unknown): unknown {
  if (!isRecord(event) || !isRecord(event.data)) return event;
  const { data } = event;
  if (event.type === META) return { ...event, data: withHref(data) };
  if (event.type === CUSTOM && isRecord(data.payload)) return { ...event, data: { ...data, payload: withHref(data.payload) } };
  if (event.type === PLUGIN && isRecord(data.payload) && Array.isArray(data.payload.requests)) {
    const requests = data.payload.requests.map((request: unknown) => {
      if (!isRecord(request) || typeof request.name !== 'string') return request;
      return { ...request, name: sanitizeUrl(request.name) ?? '' };
    });
    return { ...event, data: { ...data, payload: { ...data.payload, requests } } };
  }
  return event;
}

/** Scrubs one `$snapshot` event without touching the rrweb payload's structure. */
export function scrubSnapshotEvent<E extends SanitizableEvent>(event: E): E {
  const keep: Json = {};
  const rest: Json = {};
  for (const [key, value] of Object.entries(event.properties ?? {})) {
    if (SNAPSHOT_KEYS.has(key)) keep[key] = value;
    else rest[key] = value;
  }
  const data = keep.$snapshot_data;
  if (Array.isArray(data)) keep.$snapshot_data = data.map(scrubRecordingEvent);
  const next: E = { ...event, properties: { ...sanitizeProperties(rest), ...keep } };
  if (event.$set) next.$set = sanitizeProperties(event.$set);
  if (event.$set_once) next.$set_once = sanitizeProperties(event.$set_once);
  return next;
}

/**
 * The web SDK's `before_send`. `replaySensitive` answers whether the screen
 * showing now must not be recorded (a sensitive route or a mounted
 * useSensitiveScreen hold); while it does, every `$snapshot` is dropped.
 */
export function createBeforeSend(replaySensitive: () => boolean) {
  return <E extends SanitizableEvent>(event: E | null): E | null => {
    if (!event) return null;
    if (event.event !== SNAPSHOT_EVENT) return sanitizeEvent(event);
    let sensitive = true;
    try {
      sensitive = replaySensitive();
    } catch {
      // Unknown means sensitive.
    }
    return sensitive ? null : scrubSnapshotEvent(event);
  };
}
