// The injected observability hooks. No observability package exists yet;
// whoever wires Sentry and PostHog later calls `configureServerHooks` once
// at startup. Until then every hook is a no-op. Neither hook is ever handed a
// request body, a header, a secret or an email.
//
//   onError(domain, error, context)        context holds ids and codes only
//   onServerEvent(name, props, eventId)    eventId is the provider's event id,
//                                          so a retried webhook dedupes downstream
export type ServerEventProps = Readonly<Record<string, string | number | boolean | null>>;

export interface ServerHooks {
  readonly onError?: (domain: string, error: unknown, context: Readonly<Record<string, string | number | boolean | null>>) => void;
  readonly onServerEvent?: (name: string, props: ServerEventProps, eventId: string) => void;
}

let current: ServerHooks = {};

/** Replaces the hooks. Returns the previous ones, so a test can restore them. */
export function configureServerHooks(hooks: ServerHooks): ServerHooks {
  const previous = current;
  current = hooks;
  return previous;
}

/** Calls onServerEvent; a throwing reporter never reaches the caller. */
export function emitServerEvent(name: string, props: ServerEventProps, eventId: string): void {
  try {
    current.onServerEvent?.(name, props, eventId);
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
