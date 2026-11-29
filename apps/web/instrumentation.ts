// Server entry: Next calls register() once per server runtime, and
// onRequestError for errors in server components, route handlers, server
// actions and proxy. https://docs.sentry.io/platforms/javascript/guides/nextjs/
import type { Instrumentation } from 'next';
import { captureRequestError } from '@acme/observability/sentry/next-server';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') await import('./sentry.server.config');
  if (process.env.NEXT_RUNTIME === 'edge') await import('./sentry.edge.config');
}

export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  captureRequestError(error, request, context);
};
