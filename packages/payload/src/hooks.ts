// The injected observability hooks. Nothing calls `configureServerHooks` yet,
// so every hook is a no-op. Whoever wires Sentry (@acme/observability) and
// PostHog (@acme/analytics/server) calls it once at startup. Neither hook is
// ever handed a request body, a header, a secret or an email.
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

let current: ServerHooks = {};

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
