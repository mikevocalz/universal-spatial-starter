// Sentry for the Node and edge runtimes of apps/web. apps/web/instrumentation.ts
// imports this from register() and onRequestError.
import * as Sentry from '@sentry/nextjs';
import { registerObservabilitySink } from '../hub.ts';
import { markObservabilityUnavailable } from '../hub-state.ts';
import { getRuntimeInfo } from '../runtime.ts';
import { resolveSampling } from '../sampling.ts';
import { devWarn } from './dev-warn.ts';
import { beforeBreadcrumb, beforeSend, beforeSendSpan, runtimeOptions, webDataCollection } from './hooks.ts';
import { createSentrySink } from './sink.ts';

let initialised = false;

/** The server DSN: SENTRY_DSN, else the public one (one Sentry project per app). */
export function serverDsn(): string | undefined {
  return process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;
}

/** Starts Sentry for this server runtime when a DSN is set; otherwise one development warning. */
export function initSentryServer(): void {
  if (initialised) return;
  initialised = true;

  const dsn = serverDsn();
  if (!dsn) {
    devWarn('SENTRY_DSN is not set; Sentry is off on the server.');
    markObservabilityUnavailable('unconfigured');
    return;
  }

  const runtime = getRuntimeInfo();
  const sampling = resolveSampling(runtime.appEnv, { traces: process.env.SENTRY_TRACES_SAMPLE_RATE });
  try {
    Sentry.init({
      dsn,
      ...runtimeOptions(runtime),
      tracesSampleRate: sampling.traces,
      dataCollection: webDataCollection(),
      beforeSend,
      beforeSendSpan,
      beforeBreadcrumb,
    });
    registerObservabilitySink(createSentrySink(Sentry));
  } catch (error) {
    devWarn(`Sentry failed to start on the server: ${error instanceof Error ? error.message : String(error)}`);
    markObservabilityUnavailable('error');
  }
}

/** Next's onRequestError hook: reports errors from server components, route handlers, actions and proxy. */
export const captureRequestError: typeof Sentry.captureRequestError = (...args) => {
  if (!serverDsn()) return;
  Sentry.captureRequestError(...args);
};
