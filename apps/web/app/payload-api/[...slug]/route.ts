/**
 * Payload's REST API and Better Auth on this origin, at `/payload-api/*` and
 * `/payload-api/auth/*` (docs/AUTH-CONTRACT.md). apps/admin-vite
 * serves the same handler for the admin; this mount stays the Better Auth
 * origin (BETTER_AUTH_URL), so social callbacks, email links and session
 * cookies stay on the storefront's host.
 * The handler is @acme/payload's, shared by every host.
 */
async function handler(request: Request): Promise<Response> {
  const { handlePayloadRequest } = await import('@acme/payload/handler');
  return handlePayloadRequest(request);
}

export { handler as DELETE, handler as GET, handler as OPTIONS, handler as PATCH, handler as POST, handler as PUT };

// The Inbox stream (GET /payload-api/conversations/:id/stream) stays open up
// to four minutes before it asks the client to reconnect
// (packages/payload/src/inbox/stream.ts, STREAM_LIFETIME_MS). Hosts that read
// this cap a function's run time; it is set above the stream's own limit.
export const maxDuration = 300;
