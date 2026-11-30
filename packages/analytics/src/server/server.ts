// Server adapter (posthog-node) for verified backend events: the Stripe and
// RevenueCat webhook handlers the billing PR adds. Server-only events
// (purchase_*, subscription_*) are sent from here and nowhere else.
//
// Duplicate protection: PostHog does not document deduplication on the
// event uuid, so every capture first claims its eventId in a DedupeStore and
// is dropped if the id was already claimed. The uuid sent to PostHog is
// derived from the eventId (UUID v5), so a retried webhook also carries the
// same uuid.
import { createHash } from 'node:crypto';
import { PostHog } from 'posthog-node';
import { getRuntimeInfo } from '@acme/observability/runtime';
import { resolveAnalyticsConfig, type AnalyticsConfig, type AnalyticsEnv } from '../core/config.ts';
import { mayTrack, type ConsentState } from '../core/consent.ts';
import { isOpaqueUserId } from '../core/engine.ts';
import { EVENTS, isEventName } from '../core/events.ts';
import { sanitizeProperties } from '../core/sanitize.ts';
import { validateProperties } from '../core/schema.ts';
import type { FlagValue, GroupType, ServerAnalytics, ServerCapture } from '../core/types.ts';
import { superProperties } from '../core/super-properties.ts';

/** Remembers which backend event ids were already sent. */
export interface DedupeStore {
  /** True when this call is the first to claim `eventId`. */
  claim(eventId: string): Promise<boolean>;
  /** Gives the id back after a failed send, so a webhook retry can send it. */
  release(eventId: string): Promise<void>;
}

/**
 * Per-process memory of recent event ids. It stops a webhook retried within
 * one server instance; across instances (serverless) the billing PR must
 * pass a durable store, e.g. a unique constraint on the webhook event id.
 */
export function createMemoryDedupeStore(limit = 10_000): DedupeStore {
  const seen = new Set<string>();
  return {
    async claim(eventId) {
      if (seen.has(eventId)) return false;
      seen.add(eventId);
      if (seen.size > limit) seen.delete(seen.values().next().value as string);
      return true;
    },
    async release(eventId) {
      seen.delete(eventId);
    },
  };
}

// Fixed namespace for event uuids (RFC 9562 UUID v5). Changing it would give
// already-sent events new uuids.
const EVENT_NAMESPACE = 'b3f6a2a4-5d0e-4c55-9a1e-7f3d6a0c2e91';

/** A stable UUID v5 for a backend event id such as `evt_1Q...`. */
export function eventUuid(eventId: string): string {
  const namespace = Buffer.from(EVENT_NAMESPACE.replace(/-/g, ''), 'hex');
  const hash = createHash('sha1').update(namespace).update(eventId, 'utf8').digest();
  hash[6] = ((hash[6] ?? 0) & 0x0f) | 0x50;
  hash[8] = ((hash[8] ?? 0) & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** The slice of posthog-node this adapter uses; tests pass a fake. */
export interface PostHogNodeLike {
  captureImmediate(message: {
    distinctId: string;
    event: string;
    properties: Record<string, unknown>;
    uuid: string;
    timestamp?: Date;
    groups?: Record<string, string>;
  }): Promise<void>;
  alias(message: { distinctId: string; alias: string }): void;
  groupIdentify(message: { groupType: string; groupKey: string; properties?: Record<string, unknown>; distinctId?: string }): void;
  getAllFlags(distinctId: string): Promise<Record<string, FlagValue>>;
  flush(): Promise<void>;
  shutdown(timeoutMs?: number): Promise<void>;
}

export interface ServerScope extends ServerAnalytics {
  /** Fetches this person's flags so `flags.get` can answer. */
  loadFlags(): Promise<void>;
}

/**
 * Which key the server sends with. `server`: POSTHOG_SERVER_KEY, a separate
 * project only the backend writes to. `shared`: the public browser key, which
 * ships in the web bundle, so anyone can send look-alike purchase_* and
 * subscription_* events into that project. `none`: analytics is off.
 */
export type ServerKeySource = 'server' | 'shared' | 'none';

export interface ServerAnalyticsHealth {
  readonly status: AnalyticsConfig['status'];
  readonly key: ServerKeySource;
  /** True only with a server-only key: revenue and subscription tiles can be trusted. */
  readonly verifiedEventsTrustworthy: boolean;
}

/** The server's analytics settings: a key, the host for it, and where the key came from. */
export interface ServerAnalyticsEnv extends AnalyticsEnv {
  /** Defaults to `server` for an env passed in directly. */
  readonly keySource?: 'server' | 'shared';
}

/**
 * Reads POSTHOG_SERVER_KEY and POSTHOG_SERVER_HOST (server-only, optional, for
 * a separate PostHog project). Without a server key it falls back to the public
 * NEXT_PUBLIC_POSTHOG_KEY and reports `shared`.
 */
export function serverAnalyticsEnv(vars: Readonly<Record<string, string | undefined>> = process.env): ServerAnalyticsEnv {
  const consentRequired = vars.NEXT_PUBLIC_ANALYTICS_CONSENT_REQUIRED;
  const serverKey = vars.POSTHOG_SERVER_KEY?.trim();
  if (serverKey) {
    return { key: serverKey, host: vars.POSTHOG_SERVER_HOST?.trim() || vars.NEXT_PUBLIC_POSTHOG_HOST, consentRequired, keySource: 'server' };
  }
  return { key: vars.NEXT_PUBLIC_POSTHOG_KEY, host: vars.NEXT_PUBLIC_POSTHOG_HOST, consentRequired, keySource: 'shared' };
}

export interface ServerAnalyticsClient {
  readonly status: AnalyticsConfig['status'];
  /** Whether server-verified events can be trusted; for a health check. */
  health(): ServerAnalyticsHealth;
  /**
   * Analytics for one person. `consent` is that person's stored choice: the
   * server never sends for someone who has not consented (or, with
   * consentRequired off, who has opted out).
   */
  forUser(distinctId: string, options: { readonly consent: ConsentState }): ServerScope;
  flush(): Promise<void>;
  /** Call before the process exits, or the last events are lost. */
  shutdown(timeoutMs?: number): Promise<void>;
}

export interface ServerAnalyticsOptions {
  /** Defaults to serverAnalyticsEnv(): POSTHOG_SERVER_KEY, else the public key. */
  readonly env?: ServerAnalyticsEnv;
  readonly dedupe?: DedupeStore;
  readonly warn?: (message: string) => void;
  /** Builds the posthog-node client; tests inject a fake. */
  readonly createClient?: (key: string, host: string) => PostHogNodeLike;
}

const defaultClient = (key: string, host: string): PostHogNodeLike =>
  // flushAt 1 / flushInterval 0: what PostHog's Next.js guide gives for
  // short-lived server code. captureImmediate awaits each send anyway.
  new PostHog(key, { host, flushAt: 1, flushInterval: 0 }) as unknown as PostHogNodeLike;

export function createServerAnalytics(options: ServerAnalyticsOptions = {}): ServerAnalyticsClient {
  const env = options.env ?? serverAnalyticsEnv();
  const config = resolveAnalyticsConfig(env);
  const warned = new Set<string>();
  const warn =
    options.warn ??
    ((message: string) => {
      if (warned.has(message) || process.env.NODE_ENV === 'production') return;
      warned.add(message);
      console.warn(`[analytics:server] ${message}`);
    });
  if (config.status !== 'configured') warn(`server analytics is off: ${config.reason}`);
  const keySource: ServerKeySource = config.status !== 'configured' ? 'none' : (env.keySource ?? 'server');
  if (keySource === 'shared') {
    warn('server analytics is using the public NEXT_PUBLIC_POSTHOG_KEY; set POSTHOG_SERVER_KEY to a separate project, or revenue and subscription tiles can be forged');
  }
  const health: ServerAnalyticsHealth = { status: config.status, key: keySource, verifiedEventsTrustworthy: keySource === 'server' };
  const client = config.status === 'configured' ? (options.createClient ?? defaultClient)(config.key, config.host) : null;
  const dedupe = options.dedupe ?? createMemoryDedupeStore();
  const base = superProperties(getRuntimeInfo());

  return {
    status: config.status,
    health: () => health,
    flush: async () => {
      await client?.flush();
    },
    shutdown: async (timeoutMs) => {
      await client?.shutdown(timeoutMs);
    },
    forUser(initialId, { consent: initialConsent }) {
      let distinctId = initialId;
      let consent = initialConsent;
      let flags: Record<string, FlagValue> | null = null;
      const groups: Record<string, string> = {};
      const listeners = new Set<() => void>();
      const allowed = () =>
        client !== null && config.status === 'configured' && mayTrack(consent, config.consentRequired);

      const capture: ServerCapture = async (event, properties, { eventId, timestamp }) => {
        if (!allowed() || !client) return false;
        if (!isEventName(event)) {
          warn(`"${event}" is not in the event registry; not sent`);
          return false;
        }
        if (!eventId.trim()) {
          warn(`"${event}" not sent: eventId is empty`);
          return false;
        }
        const checked = validateProperties(EVENTS[event].properties, properties as Record<string, unknown>);
        if (!checked.ok) {
          warn(`"${event}" not sent: ${checked.problem}`);
          return false;
        }
        if (!(await dedupe.claim(eventId))) return false;
        try {
          await client.captureImmediate({
            distinctId,
            event,
            properties: { ...base, ...sanitizeProperties(checked.properties) },
            uuid: eventUuid(eventId),
            timestamp,
            groups: Object.keys(groups).length ? { ...groups } : undefined,
          });
          return true;
        } catch (error) {
          await dedupe.release(eventId);
          throw error;
        }
      };

      return {
        capture,
        screen: () => warn('screen() has no meaning on the server; ignored'),
        identify(userId) {
          if (!isOpaqueUserId(userId)) {
            warn('identify() takes the opaque Better Auth user id; ignored');
            return;
          }
          // Links the anonymous id this scope started with to the user id.
          if (allowed() && client && userId !== distinctId) client.alias({ distinctId: userId, alias: distinctId });
          distinctId = userId;
        },
        alias(alias) {
          if (allowed() && client && isOpaqueUserId(alias)) client.alias({ distinctId, alias });
        },
        reset() {
          // The server holds no identity between requests.
        },
        group(type: GroupType, key, properties) {
          if (!isOpaqueUserId(key)) return;
          groups[type] = key;
          if (allowed() && client) client.groupIdentify({ groupType: type, groupKey: key, properties: sanitizeProperties(properties), distinctId });
        },
        setConsent(next) {
          consent = next;
        },
        flags: {
          get: (key) => (allowed() ? flags?.[key] : undefined),
          loaded: () => flags !== null,
          subscribe: (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
        },
        async loadFlags() {
          if (!allowed() || !client) return;
          flags = await client.getAllFlags(distinctId);
          for (const listener of listeners) listener();
        },
      };
    },
  };
}
