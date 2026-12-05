// Native CRM's first read surface. A shopper session, stale role claim or
// machine identity must never grant it. Do not reuse this read to authorize
// later mutations; every operation must check its own current permissions.
import type { Endpoint, PayloadRequest, Where } from 'payload';
import { DEFAULT_ROLE, readRole, readUserId } from '../access/roles.ts';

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
async function verifiedAdmin(user: unknown, store: Pick<AdminWorkspaceStore, 'currentUser'>): Promise<Response | { id: number | string }> {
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

const CUSTOMER_PAGE_SIZE = 20;
const MAX_CUSTOMER_PAGE = 10_000;

type CustomerPage = { docs: unknown[]; hasNextPage: boolean };
type CustomerStore = Pick<AdminWorkspaceStore, 'currentUser'> & {
  findCustomers(page: number, keyword?: string): Promise<CustomerPage>;
};

export async function adminCustomers(user: unknown, store: CustomerStore, query: URLSearchParams, readSearch?: () => Promise<unknown>): Promise<Response> {
  try {
    const grant = await verifiedAdmin(user, store);
    if (grant instanceof Response) return grant;
    let page: number;
    let keyword: string | undefined;
    if (readSearch) {
      const body = await readSearch().catch(() => null);
      if (typeof body !== 'object' || body === null || !('page' in body) || typeof body.page !== 'number' ||
          !('term' in body) || typeof body.term !== 'string' || body.term.length > 120 ||
          /[\x00-\x1f\x7f]/.test(body.term)) return json({ error: 'invalid_search' }, 400);
      const term = body.term.trim();
      if (term.length < 2) return json({ error: 'invalid_search' }, 400);
      // Payload's Postgres adapter wraps contains in %, then binds an ILIKE
      // parameter. Treat the supplied term literally, including email underscores.
      keyword = term.replace(/[\\%_]/g, '\\$&');
      page = body.page;
    } else {
      const pages = query.getAll('page');
      const input = pages[0] ?? '1';
      if (pages.length > 1 || !/^[1-9]\d{0,4}$/.test(input)) return json({ error: 'invalid_page' }, 400);
      page = Number(input);
    }
    if (!Number.isSafeInteger(page) || page < 1 || page > MAX_CUSTOMER_PAGE) return json({ error: 'invalid_page' }, 400);
    const result = await store.findCustomers(page, keyword);
    const customers = result.docs.slice(0, CUSTOMER_PAGE_SIZE).flatMap(row => {
      if (typeof row !== 'object' || row === null || readRole(row) !== DEFAULT_ROLE ||
          !('id' in row) || (typeof row.id !== 'string' && typeof row.id !== 'number') ||
          !('email' in row) || typeof row.email !== 'string') return [];
      const name = 'name' in row && typeof row.name === 'string' ? row.name.trim() : '';
      return [{ id: String(row.id), name, email: row.email }];
    });
    return json({ principalId: String(grant.id), page, customers, hasNextPage: result.hasNextPage && page < MAX_CUSTOMER_PAGE }, 200);
  } catch {
    return json({ error: 'customers_unavailable' }, 503);
  }
}

function customerStore(req: PayloadRequest): CustomerStore {
  return {
    currentUser: payloadStore(req).currentUser,
    findCustomers: (page, keyword) => {
      const customerRole: Where = { role: { equals: DEFAULT_ROLE } };
      const where: Where = keyword ? { and: [customerRole, { or: [
        { name: { contains: keyword } }, { email: { contains: keyword } },
      ] }] } : customerRole;
      return req.payload.find({
        collection: 'users', where,
        select: { id: true, role: true, name: true, email: true },
        sort: '-id',
        limit: CUSTOMER_PAGE_SIZE, page, depth: 0, overrideAccess: false, user: req.user, req,
      });
    },
  };
}

export const adminWorkspaceCustomersEndpoint: Endpoint = {
  path: '/admin-workspace/customers',
  method: 'get',
  handler: req => adminCustomers(req.user, customerStore(req), new URL(req.url ?? '/', 'http://localhost').searchParams),
};

/** Read-only POST keeps names/emails out of the URL, browser history and request-path logs. */
export const adminWorkspaceCustomerSearchEndpoint: Endpoint = {
  path: '/admin-workspace/customers/search',
  method: 'post',
  handler: req => adminCustomers(req.user, customerStore(req), new URLSearchParams(), async () => {
    if (req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json' ||
        Number(req.headers.get('content-length') ?? 0) > 2048 || !req.json) return null;
    return await req.json();
  }),
};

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
