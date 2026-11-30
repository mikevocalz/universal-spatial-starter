// Who may see and act in an Inbox thread (W8). A thread has two participants:
// the customer who owns it and the advisor assigned to it. Nobody else reads
// it, staff included, except `admin`. Every endpoint checks these on the
// server; the collections' REST reads use the same rules as queries.
import type { Access, Where } from 'payload';
import { readRole, readUserId, userHasRole } from '../access/roles.ts';
import { ADVISOR_ROLES } from './limits.ts';

/** A relationship value as Payload hands it back: an id, or the populated document. */
export function relId(value: unknown): number | string | undefined {
  if (typeof value === 'number' || typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'id' in value) {
    const id = (value as { id: unknown }).id;
    if (typeof id === 'number' || typeof id === 'string') return id;
  }
  return undefined;
}

/** True when two ids name the same row; Postgres ids come back as numbers, route params as strings. */
export function sameId(a: unknown, b: unknown): boolean {
  return a !== undefined && b !== undefined && a !== null && b !== null && String(a) === String(b);
}

/** The two people on a thread. */
export interface Participants {
  customer: unknown;
  staff: unknown;
}

/** Roles that may hold the staff side of a thread. */
const STAFF_SIDE_ROLES = [...ADVISOR_ROLES, 'admin'] as const;

/**
 * Which side of the thread `user` is on, or `undefined` when they are not on
 * it. Admins count as staff. The staff side also needs a current advisor
 * role, so an advisor whose role is removed loses the thread at once rather
 * than when it is reassigned.
 */
export function sideOf(user: unknown, doc: Participants): 'customer' | 'staff' | undefined {
  const id = readUserId(user);
  if (id === undefined) return undefined;
  if (sameId(relId(doc.customer), id)) return 'customer';
  if (sameId(relId(doc.staff), id) && userHasRole(user, STAFF_SIDE_ROLES)) return 'staff';
  if (readRole(user) === 'admin') return 'staff';
  return undefined;
}

/**
 * Collection read access for documents that carry `customer` and `staff`
 * (conversations, quotes): the customer, the assigned advisor, and `admin`.
 * Returns a query, so list reads filter instead of failing.
 */
export const participantsOnly: Access = ({ req }) => {
  if (readRole(req.user) === 'admin') return true;
  const id = readUserId(req.user);
  if (id === undefined) return false;
  // Only a current advisor reads the threads assigned to them (see sideOf).
  const where: Where = userHasRole(req.user, STAFF_SIDE_ROLES) ? { or: [{ customer: { equals: id } }, { staff: { equals: id } }] } : { customer: { equals: id } };
  return where;
};
