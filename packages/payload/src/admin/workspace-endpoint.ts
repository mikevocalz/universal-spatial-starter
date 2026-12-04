// Native CRM's first read surface. A shopper session, stale role claim or
// machine identity must never grant it. Do not reuse this read to authorize
// later mutations; every operation must check its own current permissions.
import type { Endpoint } from 'payload';
import { readRole, readUserId } from '../access/roles.ts';

const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow',
  Vary: 'Cookie, Authorization',
};
const json = (body: unknown, status: number) => Response.json(body, { status, headers });

export const adminWorkspaceEndpoint: Endpoint = {
  path: '/admin-workspace/overview',
  method: 'get',
  async handler(req) {
    // The Better Auth strategy tags its humans as `users`. Do not accept
    // a machine account even when its numeric id collides with a user.
    const signedIn = req.user;
    const id = readUserId(signedIn);
    if (signedIn?.collection !== 'users' || id === undefined) return json({ error: 'unauthorized' }, 401);
    if (readRole(signedIn) !== 'admin') return json({ error: 'forbidden' }, 403);
    try {
      // Select only the current role on the same authenticated principal.
      const current = await req.payload.findByID({
        collection: 'users', id, depth: 0, select: { role: true },
        disableErrors: true, overrideAccess: true, req,
      });
      if (!current || String(current.id) !== String(id) || readRole(current) !== 'admin') return json({ error: 'forbidden' }, 403);
      const asViewer = { overrideAccess: false, user: signedIn, req } as const;
      const [booked, failed] = await Promise.all([
        req.payload.count({ collection: 'consultation-slots', where: { status: { equals: 'booked' } }, ...asViewer }),
        req.payload.count({ collection: 'webhook-events', where: { status: { equals: 'failed' } }, ...asViewer }),
      ]);
      return json({ principalId: String(id), bookedConsultations: booked.totalDocs, failedWebhookEvents: failed.totalDocs }, 200);
    } catch {
      // Never serialize a database error, Stripe/webhook body or account data.
      return json({ error: 'overview_unavailable' }, 503);
    }
  },
};
