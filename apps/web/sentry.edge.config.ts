// Sentry for the edge runtime (proxy, edge route handlers). Same options as Node.
import { initSentryServer } from '@acme/observability/sentry/next-server';

initSentryServer();
