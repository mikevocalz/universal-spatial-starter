// Adapts either Sentry SDK (React Native or Next.js) to the hub's sink. Typed
// structurally against the calls used here, so one adapter serves both SDKs
// even though they sit on different @sentry/core majors (10 and 11).
import type { CaptureRequest, ObservabilitySink } from '../hub-state.ts';

interface CaptureContextLike {
  tags?: Record<string, string>;
  contexts?: Record<string, Record<string, unknown>>;
  fingerprint?: string[];
  level?: 'error';
}

export interface SentryLike {
  captureException(exception: unknown, captureContext?: CaptureContextLike): string;
  startSpan<T>(options: { name: string; op?: string; attributes?: Record<string, string | number | boolean> }, callback: () => T): T;
  setTags(tags: Record<string, string>): void;
  setUser(user: { id: string } | null): void;
}

export function createSentrySink(sentry: SentryLike): ObservabilitySink {
  return {
    capture({ domain, error, context }: CaptureRequest) {
      if (domain === null) {
        sentry.captureException(error, { level: 'error', tags: { boundary: String(context.boundary) }, contexts: { boundary: context } });
        return;
      }
      sentry.captureException(error, {
        level: 'error',
        tags: { domain },
        contexts: { domain: { name: domain, ...context } },
        // Same error type in two domains (a fetch failure in cart and in
        // auth) becomes two issues, each owned by its domain.
        fingerprint: ['{{ default }}', domain],
      });
    },
    span(domain, name, attributes, callback) {
      return sentry.startSpan({ name, op: domain, attributes: { ...attributes, 'app.domain': domain } }, callback);
    },
    setTags(tags) {
      sentry.setTags(tags);
    },
    setUser(id) {
      sentry.setUser(id ? { id } : null);
    },
  };
}
