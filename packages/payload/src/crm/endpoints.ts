// The CRM endpoints (PR #125), mounted on the existing `users` collection.
// There is no second customer record: a CRM customer is a `users` row with
// role `customer`, and its history is the existing quotes, consultation
// slots, conversations and the Medusa orders its `medusaCustomerId` links to.
//
//   GET   /users/crm                list customers in the caller's scope (search, filters, pages)
//   GET   /users/crm/export         CSV of the same list, admin and ops only, audited
//   GET   /users/:id/crm            one customer's profile and history
//   PATCH /users/:id/crm            advisor, segments, location (scoped, audited)
//   POST  /users/:id/crm/notes      add a note to the customer's activity
//
// Every read is scoped by `crmScope` (policy.ts) before it touches a row, and
// every answer is built field by field here, so no endpoint returns a raw row.
// Answers are private and never cached (inbox/http.ts `json`).
import type { Endpoint, PayloadRequest, Where } from 'payload';
import { readUserId, userHasRole } from '../access/roles.ts';
import { writeAuditLog } from '../audit/log.ts';
import { relId } from '../inbox/access.ts';
import { fail, inTransaction, json, readBody, routeId, text } from '../inbox/http.ts';
import { ADVISOR_ROLES } from '../inbox/limits.ts';
import { readMedusaAdminEnv } from '../inbox/medusa-admin.ts';
import { scrubText } from '../webhooks/scrub.ts';
import { readCommerceHistory, type CommerceHistory } from './medusa-history.ts';
import {
  CRM_EXPORT_ROLES,
  crmPermissions,
  crmScope,
  customerWhere,
  isAdvisorRole,
  MAX_EXPORT_ROWS,
  MAX_LIST_PAGE,
  type CrmScope,
} from './policy.ts';
import { CONSENT_CHANNELS, CUSTOMER_SEGMENTS, MAX_NOTE_LENGTH, NOTE_KINDS, type ConsentChannel, type CustomerSegment, type NoteKind } from './vocabulary.ts';

type Doc = Record<string, unknown>;

/** A Payload row as a plain record, read field by field below. */
const toDoc = (value: object): Doc => ({ ...value });

/** Items per history section on a profile. */
const HISTORY_LIMIT = 20;
/** Entries on the merged activity timeline. */
const ACTIVITY_LIMIT = 40;
/** Longest search string. */
const MAX_QUERY_LENGTH = 120;

export interface PersonRef {
  id: string;
  name: string;
}

export interface CustomerRow {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  commerceLinked: boolean;
  segments: CustomerSegment[];
  advisor: PersonRef | null;
  location: { city: string | null; region: string | null; country: string | null };
  consent: Record<ConsentChannel, boolean>;
}

export interface CustomerProfile extends CustomerRow {
  medusaCustomerId: string | null;
  location: { city: string | null; region: string | null; country: string | null; timeZone: string | null };
  consentUpdatedAt: string | null;
}

export type ActivityKind = 'order' | 'return' | 'quote' | 'appointment' | 'conversation' | 'note';

export interface ActivityEntry {
  kind: ActivityKind;
  id: string;
  at: string;
  label: string;
}

export interface CrmQuoteView {
  id: string;
  title: string;
  status: string;
  total: number | null;
  currencyCode: string;
  expiresAt: string | null;
  acceptedAt: string | null;
  createdAt: string;
  staff: PersonRef | null;
}

export interface CrmAppointmentView {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  staff: PersonRef | null;
}

export interface CrmConversationView {
  id: string;
  subject: string;
  topic: string;
  status: string;
  lastMessageAt: string | null;
  createdAt: string;
  staff: PersonRef | null;
}

export interface CrmNoteView {
  id: string;
  kind: NoteKind;
  body: string;
  createdAt: string;
  author: PersonRef | null;
}

interface Page<T> {
  items: T[];
  hasMore: boolean;
}

/** The `GET /users/:id/crm` answer, which the admin panel (admin/CustomerCrmPanel.tsx) reads. */
export interface CrmProfileResponse {
  customer: CustomerProfile;
  commerce: CommerceHistory;
  quotes: Page<CrmQuoteView>;
  appointments: Page<CrmAppointmentView>;
  conversations: Page<CrmConversationView>;
  notes: Page<CrmNoteView>;
  activity: ActivityEntry[];
  permissions: ReturnType<typeof crmPermissions>;
  /** Sales reps and designers to assign; empty unless the caller may assign advisors. */
  advisors: PersonRef[];
}

/** A user id from the route: Payload's PostgreSQL adapter uses serial integer ids. */
function userIdParam(req: PayloadRequest): number | undefined {
  const raw = routeId(req);
  if (raw === undefined || !/^[1-9][0-9]{0,9}$/.test(raw)) return undefined;
  const id = Number(raw);
  return id > 2_147_483_647 ? undefined : id;
}

const str = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

function segmentsOf(value: unknown): CustomerSegment[] {
  if (!Array.isArray(value)) return [];
  return value.filter((s): s is CustomerSegment => (CUSTOMER_SEGMENTS as readonly string[]).includes(String(s)));
}

function consentOf(doc: Doc): Record<ConsentChannel, boolean> {
  const group = (doc.communication ?? {}) as Doc;
  return { email: group.email === true, sms: group.sms === true, push: group.push === true };
}

function locationOf(doc: Doc) {
  const group = (doc.location ?? {}) as Doc;
  return { city: str(group.city), region: str(group.region), country: str(group.country), timeZone: str(group.timeZone) };
}

/** Display names for a set of user ids, read in one query. */
async function namesOf(req: PayloadRequest, ids: Iterable<unknown>): Promise<Map<string, string>> {
  const unique = [...new Set([...ids].map(relId).filter((id): id is number | string => id !== undefined).map(String))];
  if (unique.length === 0) return new Map();
  const found = await req.payload.find({
    collection: 'users',
    where: { id: { in: unique } },
    limit: unique.length,
    depth: 0,
    pagination: false,
    select: { name: true },
    overrideAccess: true,
    req,
  });
  return new Map(found.docs.map((doc) => [String(doc.id), typeof doc.name === 'string' && doc.name !== '' ? doc.name : 'Staff member']));
}

function personRef(names: Map<string, string>, value: unknown): PersonRef | null {
  const id = relId(value);
  if (id === undefined) return null;
  return { id: String(id), name: names.get(String(id)) ?? 'Former staff member' };
}

function rowOf(doc: Doc, names: Map<string, string>): CustomerRow {
  const location = locationOf(doc);
  return {
    id: String(doc.id),
    name: typeof doc.name === 'string' ? doc.name : '',
    email: typeof doc.email === 'string' ? doc.email : '',
    createdAt: String(doc.createdAt ?? ''),
    commerceLinked: Boolean(doc.medusaCustomerId),
    segments: segmentsOf(doc.segments),
    advisor: personRef(names, doc.advisor),
    location: { city: location.city, region: location.region, country: location.country },
    consent: consentOf(doc),
  };
}

const LIST_SELECT = {
  name: true,
  email: true,
  createdAt: true,
  medusaCustomerId: true,
  segments: true,
  advisor: true,
  location: true,
  communication: true,
} as const;

export type ListFilters = { ok: true; where: Where[]; describe: Record<string, string> } | { ok: false; message: string };

/**
 * Parses the list and export filters from the query string:
 * `q` (name or email), `segment`, `advisor` (`me`, `none` or a user id),
 * `consent` (`email`, `sms`, `push`), `linked` (`true`, `false`).
 */
export function parseFilters(params: URLSearchParams, me: number | string): ListFilters {
  const where: Where[] = [];
  const describe: Record<string, string> = {};
  const q = params.get('q')?.trim() ?? '';
  if (q !== '') {
    if (q.length > MAX_QUERY_LENGTH) return { ok: false, message: `Search with at most ${MAX_QUERY_LENGTH} characters.` };
    where.push({ or: [{ name: { like: q } }, { email: { like: q } }] });
    describe.q = 'set';
  }
  const segment = params.get('segment');
  if (segment !== null && segment !== '') {
    if (!(CUSTOMER_SEGMENTS as readonly string[]).includes(segment)) return { ok: false, message: 'Unknown segment.' };
    where.push({ segments: { in: [segment] } });
    describe.segment = segment;
  }
  const advisor = params.get('advisor');
  if (advisor !== null && advisor !== '') {
    if (advisor === 'me') where.push({ advisor: { equals: me } });
    else if (advisor === 'none') where.push({ advisor: { exists: false } });
    else if (/^[1-9][0-9]{0,9}$/.test(advisor)) where.push({ advisor: { equals: Number(advisor) } });
    else return { ok: false, message: 'Unknown advisor filter.' };
    describe.advisor = advisor === 'me' || advisor === 'none' ? advisor : 'id';
  }
  const consent = params.get('consent');
  if (consent !== null && consent !== '') {
    if (!(CONSENT_CHANNELS as readonly string[]).includes(consent)) return { ok: false, message: 'Unknown consent channel.' };
    where.push({ [`communication.${consent}`]: { equals: true } });
    describe.consent = consent;
  }
  const linked = params.get('linked');
  if (linked === 'true') where.push({ medusaCustomerId: { exists: true } });
  else if (linked === 'false') where.push({ medusaCustomerId: { exists: false } });
  else if (linked !== null && linked !== '') return { ok: false, message: 'linked is true or false.' };
  if (linked === 'true' || linked === 'false') describe.linked = linked;
  return { ok: true, where, describe };
}

function scopeOrRefuse(req: PayloadRequest): { ok: true; scope: Exclude<CrmScope, { kind: 'none' }>; me: number | string } | { ok: false; response: Response } {
  const me = readUserId(req.user);
  if (me === undefined) return { ok: false, response: fail(401, 'Sign in first.') };
  const scope = crmScope(req.user);
  if (scope.kind === 'none') return { ok: false, response: fail(403, 'Only admins, ops and advisors open customer records.') };
  return { ok: true, scope, me };
}

function searchParams(req: PayloadRequest): URLSearchParams {
  return new URL(req.url ?? 'http://localhost/').searchParams;
}

/** `GET /users/crm?q&segment&advisor&consent&linked&page&limit` */
export const listCustomersEndpoint: Endpoint = {
  path: '/crm',
  method: 'get',
  handler: async (req) => {
    const access = scopeOrRefuse(req);
    if (!access.ok) return access.response;
    const params = searchParams(req);
    const filters = parseFilters(params, access.me);
    if (!filters.ok) return fail(400, filters.message);
    const page = Math.max(1, Math.min(10_000, Number.parseInt(params.get('page') ?? '1', 10) || 1));
    const limit = Math.max(1, Math.min(MAX_LIST_PAGE, Number.parseInt(params.get('limit') ?? '25', 10) || 25));
    const sort = params.get('sort') === 'name' ? ['name', 'id'] : ['-createdAt', '-id'];
    const found = await req.payload.find({
      collection: 'users',
      where: customerWhere(access.scope, filters.where)!,
      sort,
      page,
      limit,
      depth: 0,
      select: LIST_SELECT,
      overrideAccess: true,
      req,
    });
    const docs = found.docs.map(toDoc);
    const names = await namesOf(req, docs.map((doc) => doc.advisor));
    return json({
      customers: docs.map((doc) => rowOf(doc, names)),
      page: found.page ?? page,
      totalPages: found.totalPages,
      totalDocs: found.totalDocs,
      permissions: crmPermissions(req.user),
    });
  },
};

/** A CSV cell: quoted, and neutralised when a spreadsheet would read it as a formula. */
export function csvCell(value: string | number | boolean | null): string {
  let text = value === null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export const EXPORT_COLUMNS = ['id', 'name', 'email', 'segments', 'advisor', 'consent_email', 'consent_sms', 'consent_push', 'city', 'region', 'country', 'commerce_linked', 'created_at'] as const;

/** `GET /users/crm/export?…filters`: CSV for admin and ops. Every export is audited. */
export const exportCustomersEndpoint: Endpoint = {
  path: '/crm/export',
  method: 'get',
  handler: async (req) => {
    const access = scopeOrRefuse(req);
    if (!access.ok) return access.response;
    if (!userHasRole(req.user, CRM_EXPORT_ROLES)) return fail(403, 'Only admins and ops export customer data.');
    const filters = parseFilters(searchParams(req), access.me);
    if (!filters.ok) return fail(400, filters.message);
    const where = customerWhere(access.scope, filters.where)!;
    const { totalDocs } = await req.payload.count({ collection: 'users', where, overrideAccess: true, req });
    if (totalDocs > MAX_EXPORT_ROWS) return fail(413, `This export would hold ${totalDocs} customers; narrow the filters to ${MAX_EXPORT_ROWS} or fewer.`);
    const found = await req.payload.find({
      collection: 'users',
      where,
      sort: ['id'],
      limit: MAX_EXPORT_ROWS,
      depth: 0,
      pagination: false,
      select: LIST_SELECT,
      overrideAccess: true,
      req,
    });
    const docs = found.docs.map(toDoc);
    const names = await namesOf(req, docs.map((doc) => doc.advisor));
    const lines = [EXPORT_COLUMNS.join(',')];
    for (const doc of docs) {
      const row = rowOf(doc, names);
      lines.push(
        [
          row.id,
          row.name,
          row.email,
          row.segments.join(' '),
          row.advisor?.name ?? null,
          row.consent.email,
          row.consent.sms,
          row.consent.push,
          row.location.city,
          row.location.region,
          row.location.country,
          row.commerceLinked,
          row.createdAt,
        ]
          .map(csvCell)
          .join(','),
      );
    }
    // The audit row records who exported and with which filters, never the rows.
    await writeAuditLog(req, {
      action: 'crm.customers.exported',
      actorType: 'user',
      subjectType: 'users',
      subjectId: 'crm-export',
      after: { rows: docs.length, ...filters.describe },
    });
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(`${lines.join('\r\n')}\r\n`, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="customers-${stamp}.csv"`,
        'Cache-Control': 'private, no-store',
      },
    });
  },
};

/** The customer `id` when it is in the caller's scope, read with every CRM field. */
async function loadCustomer(req: PayloadRequest, scope: Exclude<CrmScope, { kind: 'none' }>): Promise<Doc | undefined> {
  const id = userIdParam(req);
  if (id === undefined) return undefined;
  const { docs } = await req.payload.find({
    collection: 'users',
    where: customerWhere(scope, [{ id: { equals: id } }])!,
    limit: 1,
    depth: 0,
    select: { ...LIST_SELECT, role: true },
    overrideAccess: true,
    req,
  });
  return docs[0] === undefined ? undefined : toDoc(docs[0]);
}

function sortDesc(entries: ActivityEntry[]): ActivityEntry[] {
  return entries.filter((entry) => entry.at !== '').sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/** The merged, newest-first timeline of everything the profile shows. */
export function buildActivity(parts: {
  orders: { id: string; displayId: number | null; createdAt: string; status: string }[];
  returns: { id: string; createdAt: string; status: string }[];
  quotes: { id: string; title: string; createdAt: string; status: string }[];
  appointments: { id: string; startsAt: string; status: string }[];
  conversations: { id: string; subject: string; lastMessageAt: string | null; createdAt: string }[];
  notes: { id: string; kind: NoteKind; createdAt: string }[];
}): ActivityEntry[] {
  const entries: ActivityEntry[] = [
    ...parts.orders.map((o) => ({ kind: 'order' as const, id: o.id, at: o.createdAt, label: `Order ${o.displayId === null ? '' : `#${o.displayId} `}${o.status}`.replace(/\s+/g, ' ').trim() })),
    ...parts.returns.map((r) => ({ kind: 'return' as const, id: r.id, at: r.createdAt, label: `Return ${r.status}` })),
    ...parts.quotes.map((q) => ({ kind: 'quote' as const, id: q.id, at: q.createdAt, label: `Quote “${q.title}” ${q.status}` })),
    ...parts.appointments.map((a) => ({ kind: 'appointment' as const, id: a.id, at: a.startsAt, label: `Consultation ${a.status}` })),
    ...parts.conversations.map((c) => ({ kind: 'conversation' as const, id: c.id, at: c.lastMessageAt ?? c.createdAt, label: `Conversation “${c.subject}”` })),
    ...parts.notes.map((n) => ({ kind: 'note' as const, id: n.id, at: n.createdAt, label: n.kind === 'note' ? 'Note added' : `${n.kind[0]!.toUpperCase()}${n.kind.slice(1)} logged` })),
  ];
  return sortDesc(entries).slice(0, ACTIVITY_LIMIT);
}

function commerceLog(req: PayloadRequest) {
  return (message: string) => req.payload.logger.warn(`crm: medusa history: ${scrubText(message).replace(/\bcus_[A-Za-z0-9]+/g, '[customer]')}`);
}

/** Sales reps and designers, by name, for a manager's advisor picker. */
async function advisorChoices(req: PayloadRequest): Promise<PersonRef[]> {
  const found = await req.payload.find({ collection: 'users', where: { role: { in: [...ADVISOR_ROLES] } }, sort: 'name', limit: 200, depth: 0, overrideAccess: true, req, select: { name: true, email: true } });
  return found.docs.map(toDoc).map((d) => ({ id: String(d.id), name: str(d.name) ?? str(d.email) ?? `User ${String(d.id)}` }));
}

/** `GET /users/:id/crm`: the profile, its history and what the caller may change. */
export const customerProfileEndpoint: Endpoint = {
  path: '/:id/crm',
  method: 'get',
  handler: async (req) => {
    const access = scopeOrRefuse(req);
    if (!access.ok) return access.response;
    const customer = await loadCustomer(req, access.scope);
    // 404, not 403: a customer outside the caller's scope does not exist for them.
    if (customer === undefined) return fail(404, 'Not found.');
    const where = { customer: { equals: customer.id } };
    const read = { depth: 0, limit: HISTORY_LIMIT, overrideAccess: true, req } as const;
    const [quotes, appointments, conversations, notes, commerce] = await Promise.all([
      req.payload.find({ ...read, collection: 'quotes', where, sort: ['-createdAt', '-id'], select: { title: true, status: true, total: true, currencyCode: true, expiresAt: true, acceptedAt: true, createdAt: true, staff: true } }),
      req.payload.find({ ...read, collection: 'consultation-slots', where, sort: ['-startsAt', '-id'], select: { startsAt: true, endsAt: true, status: true, staff: true } }),
      req.payload.find({ ...read, collection: 'conversations', where, sort: ['-lastMessageAt', '-id'], select: { subject: true, topic: true, status: true, lastMessageAt: true, createdAt: true, staff: true } }),
      req.payload.find({ ...read, collection: 'customer-notes', where, sort: ['-createdAt', '-id'], select: { kind: true, body: true, author: true, createdAt: true } }),
      readCommerceHistory(readMedusaAdminEnv(process.env), customer.medusaCustomerId, { onError: commerceLog(req) }) as Promise<CommerceHistory>,
    ]);
    const qDocs = quotes.docs.map(toDoc);
    const aDocs = appointments.docs.map(toDoc);
    const cDocs = conversations.docs.map(toDoc);
    const nDocs = notes.docs.map(toDoc);
    const names = await namesOf(req, [customer.advisor, ...qDocs.map((d) => d.staff), ...aDocs.map((d) => d.staff), ...cDocs.map((d) => d.staff), ...nDocs.map((d) => d.author)]);

    const quoteViews = qDocs.map((d) => ({
      id: String(d.id),
      title: String(d.title ?? ''),
      status: String(d.status ?? ''),
      // The quote's own snapshot of Medusa's draft-order total, already kept on the quote.
      total: typeof d.total === 'number' ? d.total : null,
      currencyCode: String(d.currencyCode ?? ''),
      expiresAt: str(d.expiresAt),
      acceptedAt: str(d.acceptedAt),
      createdAt: String(d.createdAt ?? ''),
      staff: personRef(names, d.staff),
    }));
    const appointmentViews = aDocs.map((d) => ({ id: String(d.id), startsAt: String(d.startsAt ?? ''), endsAt: String(d.endsAt ?? ''), status: String(d.status ?? ''), staff: personRef(names, d.staff) }));
    const conversationViews = cDocs.map((d) => ({
      id: String(d.id),
      subject: String(d.subject ?? ''),
      topic: String(d.topic ?? ''),
      status: String(d.status ?? ''),
      lastMessageAt: str(d.lastMessageAt),
      createdAt: String(d.createdAt ?? ''),
      staff: personRef(names, d.staff),
    }));
    const noteViews = nDocs.map((d) => ({
      id: String(d.id),
      kind: (NOTE_KINDS as readonly string[]).includes(String(d.kind)) ? (d.kind as NoteKind) : 'note',
      body: String(d.body ?? ''),
      createdAt: String(d.createdAt ?? ''),
      author: personRef(names, d.author),
    }));
    const orders = commerce.state === 'ok' ? commerce.orders : [];
    const returns = commerce.state === 'ok' ? commerce.returns : [];
    const location = locationOf(customer);
    const profile: CustomerProfile = {
      ...rowOf(customer, names),
      medusaCustomerId: str(customer.medusaCustomerId),
      location,
      consentUpdatedAt: str(((customer.communication ?? {}) as Doc).consentUpdatedAt),
    };
    const permissions = crmPermissions(req.user);
    // Managers pick an advisor from the sales reps and designers; staff names are work facts.
    const advisors = permissions.canAssignAdvisor ? await advisorChoices(req) : [];
    const answer: CrmProfileResponse = {
      customer: profile,
      commerce,
      quotes: { items: quoteViews, hasMore: quotes.hasNextPage },
      appointments: { items: appointmentViews, hasMore: appointments.hasNextPage },
      conversations: { items: conversationViews, hasMore: conversations.hasNextPage },
      notes: { items: noteViews, hasMore: notes.hasNextPage },
      activity: buildActivity({ orders, returns, quotes: quoteViews, appointments: appointmentViews, conversations: conversationViews, notes: noteViews }),
      permissions,
      advisors,
    };
    return json(answer);
  },
};

const LOCATION_LIMITS = { city: 80, region: 80, country: 2, timeZone: 64 } as const;

type Update = { ok: true; data: Doc; before: Record<string, string | null>; after: Record<string, string | null> } | { ok: false; response: Response };

async function parseUpdate(req: PayloadRequest, customer: Doc, body: Record<string, unknown>): Promise<Update> {
  const permissions = crmPermissions(req.user);
  const data: Doc = {};
  const before: Record<string, string | null> = {};
  const after: Record<string, string | null> = {};
  if ('advisor' in body) {
    if (!permissions.canAssignAdvisor) return { ok: false, response: fail(403, 'Only admins and ops assign advisors.') };
    const value = body.advisor;
    if (value === null) data.advisor = null;
    else {
      const id = typeof value === 'number' || (typeof value === 'string' && /^[1-9][0-9]{0,9}$/.test(value)) ? Number(value) : undefined;
      if (id === undefined) return { ok: false, response: fail(400, 'advisor is a user id or null.') };
      const advisor = await req.payload.findByID({ collection: 'users', id, depth: 0, overrideAccess: true, req, disableErrors: true });
      if (!advisor || !isAdvisorRole(advisor.role)) return { ok: false, response: fail(400, 'Assign a sales rep or designer.') };
      data.advisor = advisor.id;
    }
    before.advisor = relId(customer.advisor) === undefined ? null : String(relId(customer.advisor));
    after.advisor = data.advisor === null ? null : String(data.advisor);
  }
  if ('segments' in body) {
    if (!permissions.canEditSegments) return { ok: false, response: fail(403, 'You cannot change segments.') };
    const value = body.segments;
    if (!Array.isArray(value) || value.some((s) => !(CUSTOMER_SEGMENTS as readonly string[]).includes(String(s)))) {
      return { ok: false, response: fail(400, `segments lists any of: ${CUSTOMER_SEGMENTS.join(', ')}.`) };
    }
    data.segments = [...new Set(value.map(String))];
    before.segments = segmentsOf(customer.segments).join(' ');
    after.segments = (data.segments as string[]).join(' ');
  }
  if ('location' in body) {
    if (!permissions.canEditLocation) return { ok: false, response: fail(403, 'Only admins and ops correct a customer’s location.') };
    const value = body.location;
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, response: fail(400, 'location is an object.') };
    const next: Doc = {};
    for (const [key, max] of Object.entries(LOCATION_LIMITS)) {
      const raw = (value as Doc)[key];
      if (raw === undefined) continue;
      if (raw === null || raw === '') {
        next[key] = null;
        continue;
      }
      const cleaned = text(raw, max);
      if (cleaned === undefined) return { ok: false, response: fail(400, `location.${key} is at most ${max} characters.`) };
      if (key === 'country' && !/^[A-Za-z]{2}$/.test(cleaned)) return { ok: false, response: fail(400, 'location.country is a two-letter country code.') };
      next[key] = key === 'country' ? cleaned.toUpperCase() : cleaned;
    }
    data.location = { ...locationOf(customer), ...next };
    // Location values are personal data: the audit row records that they changed, not what to.
    before.location = 'previous';
    after.location = 'changed';
  }
  if (Object.keys(data).length === 0) return { ok: false, response: fail(400, 'Send advisor, segments or location.') };
  return { ok: true, data, before, after };
}

/** `PATCH /users/:id/crm` `{ advisor?, segments?, location? }` */
export const updateCustomerEndpoint: Endpoint = {
  path: '/:id/crm',
  method: 'patch',
  handler: async (req) => {
    const access = scopeOrRefuse(req);
    if (!access.ok) return access.response;
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const customer = await loadCustomer(req, access.scope);
    if (customer === undefined) return fail(404, 'Not found.');
    const update = await parseUpdate(req, customer, parsed.value);
    if (!update.ok) return update.response;
    await inTransaction(req, async () => {
      await req.payload.update({ collection: 'users', id: customer.id as number, data: update.data, depth: 0, overrideAccess: true, req });
      await writeAuditLog(req, { action: 'crm.customer.updated', actorType: 'user', subjectType: 'users', subjectId: customer.id as number, before: update.before, after: update.after });
    });
    // Advisors cannot reassign, so the customer is still in the caller's scope.
    const refreshed = (await loadCustomer(req, access.scope))!;
    const names = await namesOf(req, [refreshed.advisor]);
    return json({ customer: rowOf(refreshed, names), permissions: crmPermissions(req.user) });
  },
};

/** `POST /users/:id/crm/notes` `{ kind, body }`: notes are append-only; corrections are new notes. */
export const addNoteEndpoint: Endpoint = {
  path: '/:id/crm/notes',
  method: 'post',
  handler: async (req) => {
    const access = scopeOrRefuse(req);
    if (!access.ok) return access.response;
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const customer = await loadCustomer(req, access.scope);
    if (customer === undefined) return fail(404, 'Not found.');
    const kind = parsed.value.kind === undefined ? 'note' : String(parsed.value.kind);
    if (!(NOTE_KINDS as readonly string[]).includes(kind)) return fail(400, `kind is one of: ${NOTE_KINDS.join(', ')}.`);
    const body = text(parsed.value.body, MAX_NOTE_LENGTH);
    if (body === undefined) return fail(400, `Write a note of up to ${MAX_NOTE_LENGTH} characters.`);
    const note = await req.payload.create({
      collection: 'customer-notes',
      data: { customer: customer.id as number, author: access.me as number, kind: kind as NoteKind, body },
      depth: 0,
      overrideAccess: true,
      req,
    });
    const names = await namesOf(req, [access.me]);
    return json({ note: { id: String(note.id), kind, body, createdAt: note.createdAt, author: personRef(names, access.me) } }, 201);
  },
};

export const crmEndpoints: Endpoint[] = [listCustomersEndpoint, exportCustomersEndpoint, customerProfileEndpoint, updateCustomerEndpoint, addNoteEndpoint];
