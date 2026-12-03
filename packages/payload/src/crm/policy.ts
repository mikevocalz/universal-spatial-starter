// Who may see and change which customer in the CRM (PR #125). One place, so
// the Users field access, the customer-notes collection and every CRM
// endpoint scope a customer the same way.
//
// - `admin` and `ops` manage every customer: they assign advisors, set
//   segments, correct location, and export.
// - An advisor (`sales-rep`, `designer`) sees only the customers assigned to
//   them (`users.advisor`), and adds notes and segments there.
// - Merchandisers have no CRM access.
// - A customer reads their own communication choices and location, never
//   segments, notes or the advisor-side history.
import type { Access, FieldAccess, Where } from 'payload';
import { readUserId, userHasRole } from '../access/roles.ts';
import { relId, sameId } from '../inbox/access.ts';
import { ADVISOR_ROLES } from '../inbox/limits.ts';

/** Staff who manage every customer record. */
export const CRM_MANAGER_ROLES = ['admin', 'ops'] as const;
/** Staff who open the CRM at all. */
export const CRM_ROLES = [...CRM_MANAGER_ROLES, ...ADVISOR_ROLES] as const;
/** Staff who may download a customer export. Advisors never can. */
export const CRM_EXPORT_ROLES = ['admin', 'ops'] as const;

/** Labels staff put on a customer. Fixed, so filters and exports agree. */
export const CUSTOMER_SEGMENTS = ['trade', 'vip', 'design-client', 'first-purchase', 'lapsed'] as const;
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number];

export const SEGMENT_LABELS: Record<CustomerSegment, string> = {
  trade: 'Trade',
  vip: 'VIP',
  'design-client': 'Design client',
  'first-purchase': 'First purchase',
  lapsed: 'Lapsed',
};

/** What a CRM note records. */
export const NOTE_KINDS = ['note', 'call', 'email', 'visit'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

/** Channels a customer opts in to. All are off until the customer turns one on. */
export const CONSENT_CHANNELS = ['email', 'sms', 'push'] as const;
export type ConsentChannel = (typeof CONSENT_CHANNELS)[number];

export const MAX_NOTE_LENGTH = 2000;
/** Rows one export may hold; a larger export must be narrowed by filters. */
export const MAX_EXPORT_ROWS = 5000;
/** Rows per list page. */
export const MAX_LIST_PAGE = 50;

export type CrmScope = { kind: 'all' } | { kind: 'assigned'; advisorId: number | string } | { kind: 'none' };

/** The customers `user` may see in the CRM. */
export function crmScope(user: unknown): CrmScope {
  // A service account's id is not a `users` row; it never opens the CRM.
  const id = readUserId(user);
  if (id === undefined) return { kind: 'none' };
  if (userHasRole(user, CRM_MANAGER_ROLES)) return { kind: 'all' };
  if (userHasRole(user, ADVISOR_ROLES)) return { kind: 'assigned', advisorId: id };
  return { kind: 'none' };
}

/**
 * The `users` query for the customers in `scope`, and'ed with `extra`.
 * Always limited to `role = customer`: staff accounts are never CRM records.
 * `undefined` for {@link CrmScope} `none`.
 */
export function customerWhere(scope: CrmScope, extra: Where[] = []): Where | undefined {
  if (scope.kind === 'none') return undefined;
  const and: Where[] = [{ role: { equals: 'customer' } }, ...extra];
  if (scope.kind === 'assigned') and.push({ advisor: { equals: scope.advisorId } });
  return { and };
}

/** True when `user` is staff with `doc` in their CRM scope. */
export function staffSeesCustomer(user: unknown, doc: { role?: unknown; advisor?: unknown } | undefined): boolean {
  if (doc === undefined || doc.role !== 'customer') return false;
  const scope = crmScope(user);
  if (scope.kind === 'all') return true;
  return scope.kind === 'assigned' && sameId(relId(doc.advisor), scope.advisorId);
}

/** True when `user` is the customer `doc` describes. */
export function isSelf(user: unknown, doc: { id?: unknown } | undefined): boolean {
  const id = readUserId(user);
  return id !== undefined && doc !== undefined && sameId(doc.id, id);
}

/** Field read: staff with the customer in scope. Customers never read it, even their own. */
export const crmStaffFieldRead: FieldAccess = ({ req, doc }) => staffSeesCustomer(req.user, doc as never);

/** Field read: the customer themself, or staff with the customer in scope. */
export const crmSelfOrStaffFieldRead: FieldAccess = ({ req, doc }) => isSelf(req.user, doc as never) || staffSeesCustomer(req.user, doc as never);

/** Field update: only the customer themself. Consent is the customer's to give. */
export const selfOnlyFieldUpdate: FieldAccess = ({ req, doc, id }) => {
  const me = readUserId(req.user);
  return me !== undefined && (sameId(id, me) || isSelf(req.user, doc as never));
};

/** Field update: the customer themself, or a CRM manager. */
export const selfOrManagerFieldUpdate: FieldAccess = (args) => userHasRole(args.req.user, CRM_MANAGER_ROLES) || selfOnlyFieldUpdate(args);

/**
 * Read access for `customer-notes`: managers read all, an advisor the notes on
 * customers assigned to them. A query, so lists filter instead of failing.
 */
export const crmNotesRead: Access = ({ req }) => {
  const scope = crmScope(req.user);
  if (scope.kind === 'all') return true;
  if (scope.kind === 'none') return false;
  return { 'customer.advisor': { equals: scope.advisorId } } satisfies Where;
};

/** What the signed-in staff member may do on one customer they can see. */
export interface CrmPermissions {
  canAddNote: boolean;
  canEditSegments: boolean;
  canAssignAdvisor: boolean;
  canEditLocation: boolean;
  canExport: boolean;
}

export function crmPermissions(user: unknown): CrmPermissions {
  const scope = crmScope(user);
  const manager = scope.kind === 'all';
  return {
    canAddNote: scope.kind !== 'none',
    canEditSegments: scope.kind !== 'none',
    canAssignAdvisor: manager,
    canEditLocation: manager,
    canExport: scope.kind !== 'none' && userHasRole(user, CRM_EXPORT_ROLES),
  };
}

/** True for a role that may be assigned as a customer's advisor. */
export function isAdvisorRole(role: unknown): boolean {
  return (ADVISOR_ROLES as readonly string[]).includes(String(role));
}
