import type { PayloadRequest } from 'payload';
import { readRole, readUserId } from '../access/roles.ts';
import { relId, sameId } from './access.ts';
import type { createConciergeLedger } from './concierge-ledger.ts';

type Ledger = ReturnType<typeof createConciergeLedger>;
type Readiness = Readonly<{ voice: boolean; video: boolean }>;
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The storefront adapter never accepts a tenant, customer, role, budget or
 * arbitrary readiness flag from a browser or model. Do not expose as a live
 * route before the worker publishes proven capability flags and reconciliation. */
export function createStorefrontConciergeAdmission(tenant: string, ledger: Ledger, readiness: () => Readiness) {
  if (!/^[a-z0-9-]{1,64}$/.test(tenant)) throw new Error('Invalid concierge tenant configuration');
  return async (req: PayloadRequest, conversationId: string, mode: unknown, requestId: unknown) => {
    const user = req.user;
    const customer = readUserId(user);
    if (customer === undefined || user?.collection !== 'users' || readRole(user) === undefined) {
      return { allowed: false, reason: 'sign-in' } as const;
    }
    if ((mode !== 'voice' && mode !== 'video') || typeof requestId !== 'string' || !REQUEST_ID.test(requestId) ||
        !/^[A-Za-z0-9_-]{1,64}$/.test(conversationId)) return { allowed: false, reason: 'invalid-request' } as const;
    const ready = readiness();
    if (!ready[mode]) return { allowed: false, reason: 'unavailable' } as const;
    const found = await req.payload.find({
      collection: 'conversations', depth: 0, limit: 1, overrideAccess: false, user, req,
      where: { and: [{ id: { equals: conversationId } }, { customer: { equals: customer } }, { status: { equals: 'open' } }] },
    });
    const row = found.docs[0];
    if (!row || !sameId(row.id, conversationId) || !sameId(relId(row.customer), customer) || row.status !== 'open') {
      return { allowed: false, reason: 'not-found' } as const;
    }
    return ledger.reserve({ tenant, customer: String(customer), conversation: String(row.id) }, mode, requestId, ready);
  };
}
