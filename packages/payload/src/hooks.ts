// The injected observability hooks. onError reports to Sentry by default
// (`sentryOnError` below), through @acme/observability's SDK-free hub: it is a
// no-op wherever Sentry has not started (no DSN, the admin, scripts, tests).
// onServerEvent is not wired: sending billing events to PostHog
// (@acme/analytics/server) needs the owner's consent decision
// (docs/release/DEPLOY-CHECKLIST.md, "Server events"). Whoever wires it calls
// configureServerHooks({ ...DEFAULT_SERVER_HOOKS, onServerEvent }) once at
// startup. Neither hook is ever handed a request body, a header, a secret or
// an email.
//
//   onError(domain, error, context)  context holds ids and codes only
//   onServerEvent(event)             a registry event (packages/analytics/src/
//                                    core/events.ts) with its properties already
//                                    in the registry's shape. Send it with
//                                    createServerAnalytics().forUser(event.distinctId,
//                                    { consent }).capture(event.name, event.properties,
//                                    { eventId: event.eventId, timestamp: event.timestamp }),
//                                    and the user's stored consent. eventId is the
//                                    provider's event id, so a retried webhook dedupes
//                                    downstream.
import { captureDomainError, isObservabilityDomain } from '@acme/observability';
import { scrubText } from './webhooks/scrub.ts';

export type ServerEventProps = Readonly<Record<string, string | number | boolean>>;

export interface ServerEvent {
  readonly name: string;
  /** The Better Auth user id the event is about, as PostHog's distinct id. */
  readonly distinctId: string;
  readonly properties: ServerEventProps;
  /** The provider's event id (RevenueCat's `event.id`). */
  readonly eventId: string;
  /** When the provider says it happened. */
  readonly timestamp: Date;
}

export interface ServerHooks {
  readonly onError?: (domain: string, error: unknown, context: Readonly<Record<string, string | number | boolean | null>>) => void;
  readonly onServerEvent?: (event: ServerEvent) => void;
}

/**
 * An error for Sentry: the name and a scrubbed message (webhooks/scrub.ts),
 * plus the stack frames only, so no message text in the stack and no
 * `cause` (an SDK error can carry a request) leaves the server.
 */
function forSentry(error: unknown): Error {
  if (!(error instanceof Error)) return new Error(scrubText(typeof error === 'string' ? error : 'Unknown error'));
  const clean = new Error(scrubText(error.message));
  clean.name = error.name;
  const frames = (error.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line));
  clean.stack = [`${clean.name}: ${clean.message}`, ...frames].join('\n');
  return clean;
}

/** The default onError: Sentry, under the domain when @acme/observability knows it (`webhooks`, `entitlements.sync`, ...). */
export function sentryOnError(domain: string, error: unknown, context: Readonly<Record<string, string | number | boolean | null>>): void {
  if (!isObservabilityDomain(domain)) return;
  captureDomainError(domain, forSentry(error), context);
}

export const DEFAULT_SERVER_HOOKS: ServerHooks = { onError: sentryOnError };

let current: ServerHooks = DEFAULT_SERVER_HOOKS;

/** Replaces the hooks. Returns the previous ones, so a test can restore them. */
export function configureServerHooks(hooks: ServerHooks): ServerHooks {
  const previous = current;
  current = hooks;
  return previous;
}

/** Calls onServerEvent; a throwing reporter never reaches the caller. */
export function emitServerEvent(event: ServerEvent): void {
  try {
    current.onServerEvent?.(event);
  } catch {
    // Reporting must not change what the webhook answers.
  }
}

/** Calls onError; a throwing reporter never reaches the caller. */
export function reportError(domain: string, error: unknown, context: Readonly<Record<string, string | number | boolean | null>>): void {
  try {
    current.onError?.(domain, error, context);
  } catch {
    // As above.
  }
}
