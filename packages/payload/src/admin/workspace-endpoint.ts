// Native CRM's first read surface. A shopper session, stale role claim or
// machine identity must never grant it. Do not reuse this read to authorize
// later mutations; every operation must check its own current permissions.
import type { Endpoint, PayloadRequest } from 'payload';
import { readRole, readUserId } from '../access/roles.ts';

const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow',
  Vary: 'Cookie, Authorization',
};
const json = (body: unknown, status: number) => Response.json(body, { status, headers });

// The session proves the principal; the stored membership proves the current role.
async function verifiedAdmin(req: PayloadRequest) {
  const signedIn = req.user;
  const id = readUserId(signedIn);
  // A Better Auth user is tagged as "users". Do not accept machine identities
  // even when their numeric id collides with a user record.
  if (signedIn?.collection !== 'users' || id === undefined) return json({ error: 'unauthorized' }, 401);
  if (readRole(signedIn) !== 'admin') return json({ error: 'forbidden' }, 403);
  const current = await req.payload.findByID({
    collection: 'users', id, depth: 0, select: { role: true },
    disableErrors: true, overrideAccess: true, req,
  });
  if (!current || String(current.id) !== String(id) || readRole(current) !== 'admin') return json({ error: 'forbidden' }, 403);
  return { id, signedIn };
}

/** Pay only the role check when deciding whether to display a menu link. */
export const adminWorkspaceAccessEndpoint: Endpoint = {
  path: '/admin-workspace/access',
  method: 'get',
  async handler(req) {
    try {
      const grant = await verifiedAdmin(req);
      if (grant instanceof Response) return grant;
      return json({ principalId: String(grant.id) }, 200);
    } catch {
      return json({ error: 'access_unavailable' }, 503);
    }
  },
};

export const adminWorkspaceEndpoint: Endpoint = {
  path: '/admin-workspace/overview',
  method: 'get',
  async handler(req) {
    try {
      const grant = await verifiedAdmin(req);
      if (grant instanceof Response) return grant;
      const asViewer = { overrideAccess: false, user: grant.signedIn, req } as const;
      const [booked, failed] = await Promise.all([
        req.payload.count({ collection: 'consultation-slots', where: { status: { equals: 'booked' } }, ...asViewer }),
        req.payload.count({ collection: 'webhook-events', where: { status: { equals: 'failed' } }, ...asViewer }),
      ]);
      return json({ principalId: String(grant.id), bookedConsultations: booked.totalDocs, failedWebhookEvents: failed.totalDocs }, 200);
    } catch {
      // Never serialize a database error, Stripe/webhook body or account data.
      return json({ error: 'overview_unavailable' }, 503);
    }
  },
};
