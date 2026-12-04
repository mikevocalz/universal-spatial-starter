// Shared rules for every consultation write (#107): one lock order, one
// overlap query and one outbox writer, so booking, cancelling, moving and
// offering a series agree with each other.
//
// Lock order. Every write takes its transaction-scoped advisory locks in this
// order, each group ascending by id:
//   customers → slots → advisors
// A write that learns a participant only after reading a slot (book reads the
// advisor from the slot) still takes that lock after the slot locks, so two
// writes can never wait on each other in a cycle.
import type { PayloadRequest } from 'payload';
import { relId } from './access.ts';
import { lockKey } from './http.ts';
import type { SchedulingEventType } from './limits.ts';

type Doc = Record<string, unknown>;
type Id = number | string;

const ascending = (ids: Iterable<Id | undefined>) =>
  [...new Set([...ids].filter((id): id is Id => id !== undefined).map(String))].sort((a, b) =>
    a.length - b.length || (a < b ? -1 : a > b ? 1 : 0),
  );

/** Customer locks: the first group. */
export async function lockCustomers(req: PayloadRequest, ids: Iterable<Id | undefined>): Promise<void> {
  for (const id of ascending(ids)) await lockKey(req, `consultation-customer:${id}`);
}

/** Slot locks: the second group. The key matches the one join and cancel always used. */
export async function lockSlots(req: PayloadRequest, ids: Iterable<Id | undefined>): Promise<void> {
  for (const id of ascending(ids)) await lockKey(req, `slot:${id}`);
}

/** Advisor locks: the last group. */
export async function lockAdvisors(req: PayloadRequest, ids: Iterable<Id | undefined>): Promise<void> {
  for (const id of ascending(ids)) await lockKey(req, `consultation-advisor:${id}`);
}

/**
 * The id of a booked consultation that overlaps `[start, end)` for any of the
 * given advisors or customers, ignoring `except`. Half-open UTC intervals:
 * back-to-back appointments do not overlap, also across a DST fold.
 */
export async function bookedOverlap(
  req: PayloadRequest,
  interval: { start: Date; end: Date },
  people: { staff?: Id[]; customers?: Id[] },
  except: Id[] = [],
): Promise<string | undefined> {
  const who = [
    ...(people.staff ?? []).map((id) => ({ staff: { equals: id } })),
    ...(people.customers ?? []).map((id) => ({ customer: { equals: id } })),
  ];
  if (who.length === 0) return undefined;
  const found = await req.payload.find({
    collection: 'consultation-slots',
    where: {
      and: [
        { status: { equals: 'booked' } },
        { startsAt: { less_than: interval.end.toISOString() } },
        { endsAt: { greater_than: interval.start.toISOString() } },
        { or: who },
        ...(except.length ? [{ id: { not_in: except } }] : []),
      ],
    },
    limit: 1,
    depth: 0,
    pagination: false,
    select: { id: true },
    overrideAccess: true,
    req,
  });
  return found.docs[0] === undefined ? undefined : String(found.docs[0].id);
}

/** The id of any open or booked slot of `staff` overlapping `[start, end)`, ignoring `except`. */
export async function advisorOverlap(req: PayloadRequest, staff: Id, interval: { start: Date; end: Date }, except: Id[] = []): Promise<string | undefined> {
  const found = await req.payload.find({
    collection: 'consultation-slots',
    where: {
      and: [
        { staff: { equals: staff } },
        { status: { in: ['open', 'booked'] } },
        { startsAt: { less_than: interval.end.toISOString() } },
        { endsAt: { greater_than: interval.start.toISOString() } },
        ...(except.length ? [{ id: { not_in: except } }] : []),
      ],
    },
    limit: 1,
    depth: 0,
    pagination: false,
    select: { id: true },
    overrideAccess: true,
    req,
  });
  return found.docs[0] === undefined ? undefined : String(found.docs[0].id);
}

/** A slot's revision; rows written before revisions existed read as 0. */
export function revisionOf(slot: Doc): number {
  const value = Number(slot.revision ?? 0);
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

/**
 * The client's `expectedRevision`: `undefined` when absent, `null` when
 * present but not a non-negative integer.
 */
export function readExpectedRevision(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

/**
 * Writes one scheduling event on `req`'s open transaction. `slot` is the row
 * after the change, so its revision names this transition; a second write of
 * the same transition fails on the unique occurrence key.
 */
export async function recordSchedulingEvent(
  req: PayloadRequest,
  type: SchedulingEventType,
  slot: Doc,
  actor: 'customer' | 'staff' | 'admin' | 'system',
  extra: { fromSlot?: Id; customer?: Id; previousStartsAt?: unknown } = {},
): Promise<void> {
  const customer = extra.customer ?? relId(slot.customer);
  const asId = (id: Id | undefined) => (typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id) as number | undefined;
  await req.payload.create({
    collection: 'scheduling-events',
    data: {
      occurrenceKey: `${type}:${String(slot.id)}:${revisionOf(slot)}`,
      type,
      slot: slot.id as number,
      revision: revisionOf(slot),
      fromSlot: asId(extra.fromSlot),
      previousStartsAt: extra.previousStartsAt === undefined ? undefined : String(extra.previousStartsAt),
      customer: asId(customer),
      staff: asId(relId(slot.staff)),
      startsAt: String(slot.startsAt),
      endsAt: String(slot.endsAt),
      actor,
    },
    depth: 0,
    overrideAccess: true,
    req,
  });
}
