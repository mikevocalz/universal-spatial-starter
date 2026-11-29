/**
 * Payload's REST API and Better Auth on this origin, at `/payload-api/*` and
 * `/payload-api/auth/*` (docs/evidence/W4/CONTRACT.md). W4c moves the mount
 * to apps/admin-vite with the admin (docs/adr/0005-admin-topology.md); the
 * paths stay the same. The handler is @acme/payload's, shared by every host.
 */
async function handler(request: Request): Promise<Response> {
  const { handlePayloadRequest } = await import('@acme/payload/handler');
  return handlePayloadRequest(request);
}

export { handler as DELETE, handler as GET, handler as OPTIONS, handler as PATCH, handler as POST, handler as PUT };
