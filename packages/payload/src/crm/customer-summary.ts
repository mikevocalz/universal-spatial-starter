import type { Endpoint } from 'payload';
import { readRole, readUserId } from '../access/roles.ts';
import { fail, json, routeId } from '../inbox/http.ts';

const PAGE_SIZE = 20;

export const customerSummaryEndpoint: Endpoint = {
  path: '/:id/crm-summary',
  method: 'get',
  handler: async (req) => {
    const actorId = readUserId(req.user);
    if (actorId === undefined) return fail(401, 'Sign in first.');

    const rawId = routeId(req);
    // Payload's PostgreSQL adapter uses integer user IDs.
    const id = rawId === undefined || !/^[1-9][0-9]{0,9}$/.test(rawId) ? 0 : Number(rawId);
    if (id === 0 || id > 2_147_483_647 || (readRole(req.user) !== 'admin' && String(actorId) !== rawId)) {
      return fail(404, 'Not found.');
    }

    const read = { depth: 0, overrideAccess: false, req } as const;
    const { docs: [customer] } = await req.payload.find({
      ...read,
      collection: 'users',
      where: { id: { equals: id }, role: { equals: 'customer' } },
      limit: 1,
      select: { name: true, medusaCustomerId: true },
    });
    if (!customer) return fail(404, 'Not found.');

    const where = { customer: { equals: customer.id } };
    const [quotes, appointments] = await Promise.all([
      req.payload.find({
        ...read,
        collection: 'quotes',
        where,
        sort: ['-createdAt', '-id'],
        limit: PAGE_SIZE,
        select: { status: true, createdAt: true, expiresAt: true },
      }),
      req.payload.find({
        ...read,
        collection: 'consultation-slots',
        // An unavailable appointment collection must not hide accessible quotes.
        disableErrors: true,
        where,
        sort: ['-startsAt', '-id'],
        limit: PAGE_SIZE,
        select: { status: true, startsAt: true, endsAt: true },
      }),
    ]);
    return json({
      customer: { id: customer.id, name: customer.name, commerceLinked: Boolean(customer.medusaCustomerId) },
      quotes: {
        items: quotes.docs.map(({ id, status, createdAt, expiresAt }) => ({ id, status, createdAt, expiresAt })),
        hasMore: quotes.hasNextPage,
      },
      appointments: {
        items: appointments.docs.map(({ id, status, startsAt, endsAt }) => ({ id, status, startsAt, endsAt })),
        hasMore: appointments.hasNextPage,
      },
    });
  },
};
