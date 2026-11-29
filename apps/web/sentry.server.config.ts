// Sentry for the Node.js runtime. Options live in @acme/observability so web,
// native and server share one scrubber and one sampling table.
import { initSentryServer } from '@acme/observability/sentry/next-server';

initSentryServer();
