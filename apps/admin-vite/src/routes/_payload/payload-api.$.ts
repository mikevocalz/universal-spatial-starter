/**
 * Payload's REST catch-all on the admin origin, including Better Auth at
 * `/payload-api/auth/*`. The admin panel calls `routes.api` on its own
 * origin, so this host serves the same API as apps/web, through the same
 * @acme/payload handler (origin check, private cache headers) on the same
 * config. apps/web stays the Better Auth origin (docs/AUTH-CONTRACT.md).
 *
 * `payloadApiHandlers` from the adapter is not used: it re-adds a hard-coded
 * `/api` prefix, so with `routes.api: '/payload-api'` Payload would answer
 * "Route not found" (NYC-MON apps/admin-vite/src/routes/_payload/payload-api.$.ts).
 *
 * `server.handlers` is a literal key on the options object because that is the
 * shape TanStack Start's client compiler strips; the dynamic import keeps the
 * Postgres pool out of the browser bundle if it ever did not.
 */
import { createFileRoute } from '@tanstack/react-router';

const handler = async ({ request }: { request: Request }): Promise<Response> => {
  const { handlePayloadRequest } = await import('@acme/payload/handler');
  return handlePayloadRequest(request);
};

export const Route = createFileRoute('/_payload/payload-api/$')({
  server: {
    handlers: {
      DELETE: handler,
      GET: handler,
      OPTIONS: handler,
      PATCH: handler,
      POST: handler,
      PUT: handler,
    },
  },
});
