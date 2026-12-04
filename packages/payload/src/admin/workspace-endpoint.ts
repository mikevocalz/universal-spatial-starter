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

/** The reads the workspace needs, bound to one request. */
export interface AdminWorkspaceStore {
  /** The stored user row (role only), read with access overridden. */
  currentUser(id: number | string): Promise<unknown>;
  /** Counts read as the signed-in user, so collection access still applies. */
  countBookedConsultations?(): Promise<number>;
  countFailedWebhookEvents(): Promise<number>;
}

function payloadStore(req: PayloadRequest, consultationsEnabled = false): AdminWorkspaceStore {
  const asViewer = { overrideAccess: false, user: req.user, req } as const;
  return {
    currentUser: (id) => req.payload.findByID({
      collection: 'users', id, depth: 0, select: { role: true },
      disableErrors: true, overrideAccess: true, req,
    }),
    ...(consultationsEnabled ? {
      countBookedConsultations: async () =>
        (await req.payload.count({ collection: 'consultation-slots', where: { status: { equals: 'booked' } }, ...asViewer })).totalDocs,
    } : {}),
    countFailedWebhookEvents: async () =>
      (await req.payload.count({ collection: 'webhook-events', where: { status: { equals: 'failed' } }, ...asViewer })).totalDocs,
  };
}

// The session proves the principal; the stored membership proves the current role.
async function verifiedAdmin(user: unknown, store: AdminWorkspaceStore): Promise<Response | { id: number | string }> {
  const id = readUserId(user);
  // A Better Auth user is tagged as "users". Do not accept machine identities
  // even when their numeric id collides with a user record.
  const collection = typeof user === 'object' && user !== null && 'collection' in user ? user.collection : undefined;
  if (collection !== 'users' || id === undefined) return json({ error: 'unauthorized' }, 401);
  if (readRole(user) !== 'admin') return json({ error: 'forbidden' }, 403);
  const current = await store.currentUser(id);
  const currentId = typeof current === 'object' && current !== null && 'id' in current ? current.id : undefined;
  if (String(currentId) !== String(id) || readRole(current) !== 'admin') return json({ error: 'forbidden' }, 403);
  return { id };
}

/** Pay only the role check when deciding whether to display a menu link. */
export async function adminAccess(user: unknown, store: AdminWorkspaceStore): Promise<Response> {
  try {
    const grant = await verifiedAdmin(user, store);
    if (grant instanceof Response) return grant;
    return json({ principalId: String(grant.id) }, 200);
  } catch {
    return json({ error: 'access_unavailable' }, 503);
  }
}

export async function adminOverview(user: unknown, store: AdminWorkspaceStore): Promise<Response> {
  try {
    const grant = await verifiedAdmin(user, store);
    if (grant instanceof Response) return grant;
    const [bookedConsultations, failedWebhookEvents] = await Promise.all([
      store.countBookedConsultations?.() ?? null,
      store.countFailedWebhookEvents(),
    ]);
    return json({ principalId: String(grant.id), bookedConsultations, failedWebhookEvents }, 200);
  } catch {
    // Never serialize a database error, Stripe/webhook body or account data.
    return json({ error: 'overview_unavailable' }, 503);
  }
}

export const adminWorkspaceAccessEndpoint: Endpoint = {
  path: '/admin-workspace/access',
  method: 'get',
  handler: (req) => adminAccess(req.user, payloadStore(req)),
};

export function adminWorkspaceEndpoint(consultationsEnabled: boolean): Endpoint {
  return {
    path: '/admin-workspace/overview',
    method: 'get',
    handler: (req) => adminOverview(req.user, payloadStore(req, consultationsEnabled)),
  };
}
