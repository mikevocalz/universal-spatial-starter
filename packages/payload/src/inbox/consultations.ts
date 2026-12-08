// Consultation endpoints (W8), mounted on the consultation-slots collection:
//   GET  /consultation-slots/open      future open slots, with advisor names
//   GET  /consultation-slots/mine      the reader's bookings (either side)
//   POST /consultation-slots/:id/book  a customer books an open slot
//   POST /consultation-slots/:id/cancel either participant cancels
//   POST /consultation-slots/:id/join  a booked participant gets a Fishjam peer token
//   GET  /consultation-slots/:id/move-options  the customer's open times with their advisor
//   POST /consultation-slots/:id/move  move a booking to another open time, or drag a slot's time
//   POST /consultation-slots/series    an advisor offers a weekly time in their own time zone
// Every write follows the lock order in scheduling.ts and records its
// transition in the scheduling-events outbox in the same transaction.
// The booking posts into a conversation between the customer and the
// advisor, so the call and its follow-up quote share one thread.
import type { Endpoint, PayloadRequest, Where } from 'payload';
import { readRole, readUserId, userHasRole } from '../access/roles.ts';
import { relId, sameId } from './access.ts';
import { pushToOtherSide, writeMessage } from './endpoints.ts';
import { closeConsultationRoom, joinConsultationRoom, readFishjamEnv } from './fishjam.ts';
import { fail, inTransaction, json, overLimit, readBody, routeId, text } from './http.ts';
import { ADVISOR_ROLES, JOIN_EARLY_MINUTES, MAX_ACTIVE_BOOKINGS_PER_CUSTOMER, MAX_SERIES_SLOTS, MAX_SERIES_WEEKS, MAX_SLOT_MINUTES, MIN_SLOT_MINUTES, TOPICS, type Topic } from './limits.ts';
import { advisorOverlap, bookedOverlap, lockAdvisors, lockCustomers, lockSlots, readExpectedRevision, recordSchedulingEvent, revisionOf } from './scheduling.ts';
import { addCalendarDays, isTimeZone, zonedInstants } from './zoned-time.ts';
import { loadPeople, personView, type PersonView } from './views.ts';

type Doc = Record<string, unknown>;

export interface SlotView {
  id: string;
  startsAt: string;
  endsAt: string;
  status: 'open' | 'booked' | 'cancelled';
  note: string | null;
  /** The customer's booking note; only for the two participants. */
  customerNote: string | null;
  staff: PersonView | null;
  customer: PersonView | null;
  conversationId: string | null;
  /** Which side the reader is on, when they are on the booking. */
  you: 'customer' | 'staff' | null;
  /** True from {@link JOIN_EARLY_MINUTES} before the start until the end, for a booked participant. */
  canJoin: boolean;
  /** Send back as `expectedRevision` when moving or cancelling, so a stale copy gets a 409. */
  revision: number;
}

function joinWindowOpen(doc: Doc, now = Date.now()): boolean {
  const start = new Date(String(doc.startsAt)).getTime();
  const end = new Date(String(doc.endsAt)).getTime();
  return now >= start - JOIN_EARLY_MINUTES * 60_000 && now <= end;
}

async function slotViews(req: PayloadRequest, docs: Doc[]): Promise<SlotView[]> {
  const me = readUserId(req.user);
  const people = await loadPeople(
    req,
    docs.flatMap((doc) => [doc.staff, doc.customer]),
  );
  return docs.map((doc) => {
    const you = sameId(relId(doc.customer), me) ? 'customer' : sameId(relId(doc.staff), me) ? 'staff' : null;
    const isBooked = doc.status === 'booked';
    return {
      id: String(doc.id),
      startsAt: String(doc.startsAt),
      endsAt: String(doc.endsAt),
      status: (doc.status ?? 'open') as SlotView['status'],
      note: typeof doc.note === 'string' ? doc.note : null,
      customerNote: you !== null && typeof doc.customerNote === 'string' ? doc.customerNote : null,
      staff: personView(people, doc.staff),
      // An open slot's customer is empty; another person's booking is never listed.
      customer: you === null ? null : personView(people, doc.customer),
      conversationId: you === null ? null : relId(doc.conversation) === undefined ? null : String(relId(doc.conversation)),
      you,
      canJoin: isBooked && you !== null && joinWindowOpen(doc),
      revision: revisionOf(doc),
    };
  });
}

/** `GET /consultation-slots/open?topic=sales|design`: bookable slots, soonest first. */
const openEndpoint: Endpoint = {
  path: '/open',
  method: 'get',
  handler: async (req) => {
    if (readUserId(req.user) === undefined) return fail(401, 'Sign in first.');
    const topic = (TOPICS as readonly string[]).includes(String(req.query?.topic)) ? (req.query?.topic as Topic) : undefined;
    const and: Where[] = [{ status: { equals: 'open' } }, { startsAt: { greater_than: new Date().toISOString() } }];
    if (topic !== undefined) {
      const role = topic === 'sales' ? 'sales-rep' : 'designer';
      const advisors = await req.payload.find({ collection: 'users', where: { role: { in: [role, 'admin'] } }, limit: 100, depth: 0, overrideAccess: true, req });
      if (advisors.docs.length === 0) return json({ slots: [] });
      and.push({ staff: { in: advisors.docs.map((doc) => doc.id) } });
    }
    const found = await req.payload.find({ collection: 'consultation-slots', where: { and }, sort: 'startsAt', limit: 60, depth: 0, overrideAccess: true, req });
    return json({ slots: await slotViews(req, found.docs) });
  },
};

/** `GET /consultation-slots/mine`: bookings the reader is on, and an advisor's own open slots. */
const mineEndpoint: Endpoint = {
  path: '/mine',
  method: 'get',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const found = await req.payload.find({
      collection: 'consultation-slots',
      where: { and: [{ or: [{ customer: { equals: me } }, { staff: { equals: me } }] }, { endsAt: { greater_than: since } }, { status: { not_equals: 'cancelled' } }] },
      sort: 'startsAt',
      limit: 100,
      depth: 0,
      overrideAccess: true,
      req,
    });
    return json({ slots: await slotViews(req, found.docs) });
  },
};

/** The thread for this customer and advisor: the newest open one, or a new one. */
async function threadFor(req: PayloadRequest, customer: number | string, staff: number | string, subject: string): Promise<Doc> {
  const found = await req.payload.find({
    collection: 'conversations',
    where: { and: [{ customer: { equals: customer } }, { staff: { equals: staff } }, { status: { equals: 'open' } }] },
    sort: '-lastMessageAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  });
  if (found.docs[0]) return found.docs[0];
  const advisor = await req.payload.findByID({ collection: 'users', id: staff, depth: 0, overrideAccess: true, req });
  const topic = readRole(advisor) === 'designer' ? 'design' : 'sales';
  return await req.payload.create({
    collection: 'conversations',
    data: { subject, topic, customer: customer as number, staff: staff as number, status: 'open' },
    depth: 0,
    overrideAccess: true,
    req,
  });
}

const when = (iso: unknown) =>
  new Date(String(iso)).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' });

/** Tells the collection hooks that this endpoint already took the scheduling locks. */
const SCHEDULING = { scheduling: true } as const;

/** The answer for a write that named a revision the slot has moved past. */
const stale = () => fail(409, 'This consultation changed since you loaded it. Reload and try again.');

/**
 * `POST /consultation-slots/:id/book` `{ note?, expectedRevision? }`: books an open future slot
 * for the signed-in customer. The customer, slot and advisor transaction
 * locks serialize overlapping bookings and the per-customer booking limit.
 */
const bookEndpoint: Endpoint = {
  path: '/:id/book',
  method: 'post',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    if (readRole(req.user) !== 'customer') return fail(403, 'Consultations are booked from a customer account.');
    const id = routeId(req);
    if (id === undefined) return fail(404, 'Not found.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const note = parsed.value.note === undefined || parsed.value.note === '' ? undefined : text(parsed.value.note, 240);
    const expected = readExpectedRevision(parsed.value.expectedRevision);
    if (expected === null) return fail(400, 'expectedRevision must be a whole number.');

    const outcome = await inTransaction(req, async () => {
      // Lock order from scheduling.ts: customer, slot, then the slot's advisor.
      // A slot-only lock cannot protect one person across slot IDs.
      await lockCustomers(req, [me]);
      await lockSlots(req, [id]);
      const slot = (await req.payload.findByID({ collection: 'consultation-slots', id, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null;
      if (!slot) return { ok: false as const, response: fail(404, 'Not found.') };
      if (slot.status !== 'open') return { ok: false as const, response: fail(409, 'Someone else just booked this time. Choose another.') };
      if (expected !== undefined && expected !== revisionOf(slot)) return { ok: false as const, response: stale() };
      const staff = relId(slot.staff);
      if (staff === undefined) return { ok: false as const, response: fail(409, 'This advisor is no longer available. Choose another time.') };
      await lockAdvisors(req, [staff]);

      // Check against the time after waiting for all locks, not request arrival.
      const now = new Date();
      const start = new Date(String(slot.startsAt));
      const end = new Date(String(slot.endsAt));
      if (!(start > now) || !(end > start)) return { ok: false as const, response: fail(409, 'This time is no longer available. Choose another.') };
      const limited = await overLimit(
        req,
        'consultation-slots',
        { and: [{ customer: { equals: me } }, { status: { equals: 'booked' } }, { endsAt: { greater_than: now.toISOString() } }] },
        MAX_ACTIVE_BOOKINGS_PER_CUSTOMER,
        `You can hold ${MAX_ACTIVE_BOOKINGS_PER_CUSTOMER} upcoming consultations at a time. Cancel one to book another.`,
      );
      if (limited) return { ok: false as const, response: limited };

      // Half-open UTC intervals: adjacent appointments are allowed, including
      // repeated local times at a DST fold. Only confirmed bookings take capacity.
      if (await bookedOverlap(req, { start, end }, { staff: [staff], customers: [me] })) {
        return { ok: false as const, response: fail(409, 'This time overlaps another consultation. Choose another.') };
      }
      const thread = await threadFor(req, me, staff, 'Video consultation');
      const updated = await req.payload.update({
        collection: 'consultation-slots',
        id,
        data: { status: 'booked', customer: me as number, conversation: thread.id as number, customerNote: note ?? null },
        depth: 0,
        overrideAccess: true,
        context: SCHEDULING,
        req,
      });
      await writeMessage(req, thread, { kind: 'system', body: `Video consultation booked for ${when(slot.startsAt)}.` });
      await recordSchedulingEvent(req, 'appointment.booked', updated, 'customer');
      return { ok: true as const, slot: updated, thread };
    });
    if (!outcome.ok) return outcome.response;
    pushToOtherSide(req, outcome.thread, 'customer');
    const [view] = await slotViews(req, [outcome.slot]);
    return json({ slot: view }, 201);
  },
};

/**
 * `POST /consultation-slots/:id/cancel` `{ expectedRevision? }`. A customer's cancel reopens the time
 * for others when it is still ahead; an advisor's cancel withdraws it.
 */
const cancelEndpoint: Endpoint = {
  path: '/:id/cancel',
  method: 'post',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const id = routeId(req);
    if (id === undefined) return fail(404, 'Not found.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const expected = readExpectedRevision(parsed.value.expectedRevision);
    if (expected === null) return fail(400, 'expectedRevision must be a whole number.');
    const outcome = await inTransaction(req, async () => {
      // The slot lock alone serializes cancel against book, move and join on
      // this slot; it is the second group of the lock order, so taking no
      // customer lock first is still in order.
      await lockSlots(req, [id]);
      const slot = (await req.payload.findByID({ collection: 'consultation-slots', id, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null;
      const side: 'customer' | 'staff' | undefined = slot === null ? undefined : sameId(relId(slot.customer), me) ? 'customer' : sameId(relId(slot.staff), me) ? 'staff' : undefined;
      if (!slot || side === undefined) return { ok: false as const, response: fail(404, 'Not found.') };
      if (slot.status === 'cancelled') return { ok: true as const, slot, side, thread: undefined };
      if (expected !== undefined && expected !== revisionOf(slot)) return { ok: false as const, response: stale() };
      if (new Date(String(slot.endsAt)).getTime() < Date.now()) return { ok: false as const, response: fail(409, 'This consultation has already ended.') };
      const reopen = side === 'customer' && new Date(String(slot.startsAt)).getTime() > Date.now();
      const updated = await req.payload.update({
        collection: 'consultation-slots',
        id,
        data: reopen ? { status: 'open', customer: null, conversation: null, customerPeerId: null, staffPeerId: null, fishjamRoomId: null, customerNote: null } : { status: 'cancelled' },
        depth: 0,
        overrideAccess: true,
        context: SCHEDULING,
        req,
      });
      const threadId = relId(slot.conversation);
      const thread = threadId === undefined ? undefined : ((await req.payload.findByID({ collection: 'conversations', id: threadId, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null) ?? undefined;
      if (slot.status === 'booked') {
        if (thread) await writeMessage(req, thread, { kind: 'system', body: `The video consultation for ${when(slot.startsAt)} was cancelled.` });
        await recordSchedulingEvent(req, 'appointment.cancelled', updated, side, { customer: relId(slot.customer) });
        if (reopen) await recordSchedulingEvent(req, 'appointment.reopened', updated, side);
      }
      return { ok: true as const, slot: { ...updated, fishjamRoomId: slot.fishjamRoomId }, side, thread };
    });
    if (!outcome.ok) return outcome.response;
    const env = readFishjamEnv(process.env);
    const roomId = typeof outcome.slot.fishjamRoomId === 'string' ? outcome.slot.fishjamRoomId : undefined;
    if (env && roomId) await closeConsultationRoom(env, roomId).catch((error: unknown) => req.payload.logger.warn({ err: error }, `inbox: Fishjam room for slot ${id} was not closed`));
    if (outcome.thread) pushToOtherSide(req, outcome.thread, outcome.side);
    const [view] = await slotViews(req, [outcome.slot]);
    return json({ slot: view });
  },
};

/**
 * `POST /consultation-slots/:id/join`: `{ fishjamId, peerToken }` for one of
 * the two booked participants, inside the join window. Nobody else gets a
 * token, staff and admins included.
 */
const joinEndpoint: Endpoint = {
  path: '/:id/join',
  method: 'post',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const id = routeId(req);
    if (id === undefined) return fail(404, 'Not found.');
    const env = readFishjamEnv(process.env);
    if (env === undefined) return fail(503, 'Live video is unavailable. You can still message the advisor in your consultation conversation.');

    const outcome = await inTransaction(req, async () => {
      // One join at a time per slot, so two first joins share one room.
      await lockSlots(req, [id]);
      const slot = (await req.payload.findByID({ collection: 'consultation-slots', id, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null;
      const side = slot === null || slot.status !== 'booked' ? undefined : sameId(relId(slot.customer), me) ? 'customer' : sameId(relId(slot.staff), me) ? 'staff' : undefined;
      if (!slot || side === undefined) return { ok: false as const, response: fail(404, 'Not found.') };
      if (!joinWindowOpen(slot)) return { ok: false as const, response: fail(409, `The call opens ${JOIN_EARLY_MINUTES} minutes before the start and closes at the end.`) };
      const people = await loadPeople(req, [me]);
      const name = personView(people, me)?.name ?? 'Guest';
      const peerField = side === 'customer' ? 'customerPeerId' : 'staffPeerId';
      let joined;
      try {
        joined = await joinConsultationRoom(env, {
          roomId: typeof slot.fishjamRoomId === 'string' ? slot.fishjamRoomId : undefined,
          previousPeerId: typeof slot[peerField] === 'string' ? (slot[peerField] as string) : undefined,
          name,
        });
      } catch (error) {
        // The SDK's errors carry no secret; the management token is never in them.
        req.payload.logger.warn({ err: error }, `inbox: Fishjam join for slot ${id} failed`);
        return { ok: false as const, response: fail(502, 'The video service did not answer. Try again in a minute.') };
      }
      await req.payload.update({ collection: 'consultation-slots', id, data: { fishjamRoomId: joined.roomId, [peerField]: joined.peerId }, depth: 0, overrideAccess: true, req });
      return { ok: true as const, peerToken: joined.peerToken };
    });
    if (!outcome.ok) return outcome.response;
    return json({ fishjamId: env.fishjamId, peerToken: outcome.peerToken });
  },
};

type Outcome = { ok: false; response: Response } | { ok: true; slot: Doc; thread?: Doc; side: 'customer' | 'staff' | undefined; closeRoom?: string };
const refuse = (response: Response): Outcome => ({ ok: false, response });
const readSlot = async (req: PayloadRequest, id: number | string) =>
  (await req.payload.findByID({ collection: 'consultation-slots', id, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null;
const readThread = async (req: PayloadRequest, id: unknown) => {
  const threadId = relId(id);
  return threadId === undefined ? undefined : (((await req.payload.findByID({ collection: 'conversations', id: threadId, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null) ?? undefined);
};
const MOVE_ID = /^[A-Za-z0-9_-]{1,64}$/;

const moveOptionsEndpoint: Endpoint = {
  path: '/:id/move-options',
  method: 'get',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const id = routeId(req);
    if (!id || !MOVE_ID.test(id)) return fail(404, 'Not found.');
    const source = await readSlot(req, id);
    if (!source || !sameId(relId(source.customer), me)) return fail(404, 'Not found.');
    const now = new Date();
    const staff = relId(source.staff);
    if (source.status !== 'booked' || !(new Date(String(source.startsAt)) > now) || staff === undefined) return fail(409, 'This consultation can no longer move.');
    const { docs } = await req.payload.find({
      collection: 'consultation-slots', where: { staff: { equals: staff }, status: { equals: 'open' }, startsAt: { greater_than: now.toISOString() } },
      select: { startsAt: true, endsAt: true, revision: true }, sort: 'startsAt', limit: 16, depth: 0, overrideAccess: true, req,
    });
    return json({ slots: docs.map((slot) => ({ id: String(slot.id), startsAt: slot.startsAt, endsAt: slot.endsAt, revision: revisionOf(slot) })) });
  },
};

/**
 * A booking leaves `source` for the open slot `targetId`, in one transaction:
 * the target is booked and the source reopens together, or neither changes.
 * There is no moment where the customer holds neither time, so nobody can take
 * the old time "between" a cancel and a new booking.
 */
async function moveToSlot(req: PayloadRequest, me: number | string, id: string, targetId: string, expected: number, expectedTarget?: number): Promise<Outcome> {
  if (targetId === id) return refuse(fail(400, 'Choose a different time to move to.'));
  const before = await readSlot(req, id);
  if (!before) return refuse(fail(404, 'Not found.'));
  await lockCustomers(req, [relId(before.customer)]);
  await lockSlots(req, [id, targetId]);
  const source = await readSlot(req, id);
  const admin = readRole(req.user) === 'admin';
  const side = source === null ? undefined : sameId(relId(source.customer), me) ? 'customer' as const : sameId(relId(source.staff), me) ? 'staff' as const : undefined;
  if (!source || (side === undefined && !admin)) return refuse(fail(404, 'Not found.'));
  if (revisionOf(source) !== expected || !sameId(relId(source.customer), relId(before.customer))) return refuse(stale());
  if (source.status !== 'booked') return refuse(fail(409, 'Only a booked consultation can move.'));
  const now = new Date();
  if (new Date(String(source.startsAt)) <= now) return refuse(fail(409, 'This consultation has already started.'));
  const target = await readSlot(req, targetId);
  if (!target || target.status !== 'open') return refuse(fail(409, 'That time is no longer available. Choose another.'));
  if (expectedTarget !== undefined && revisionOf(target) !== expectedTarget) return refuse(fail(409, 'The new time changed. Reload and choose a time again.'));
  const staff = relId(source.staff);
  if (!sameId(relId(target.staff), staff)) return refuse(fail(409, 'Choose another time with the same advisor.'));
  await lockAdvisors(req, [staff]);
  const start = new Date(String(target.startsAt));
  const end = new Date(String(target.endsAt));
  if (!(start > now) || !(end > start)) return refuse(fail(409, 'That time is no longer available. Choose another.'));
  const customer = relId(source.customer)!;
  if (await bookedOverlap(req, { start, end }, { staff: [staff!], customers: [customer] }, [id])) {
    return refuse(fail(409, 'That time overlaps another consultation. Choose another.'));
  }
  const booked = (await req.payload.update({
    collection: 'consultation-slots',
    id: targetId,
    data: { status: 'booked', customer: customer as number, conversation: relId(source.conversation) as number, customerNote: source.customerNote ?? null },
    depth: 0,
    overrideAccess: true,
    context: SCHEDULING,
    req,
  })) as unknown as Doc;
  const reopened = (await req.payload.update({
    collection: 'consultation-slots',
    id,
    data: { status: 'open', customer: null, conversation: null, customerNote: null, customerPeerId: null, staffPeerId: null, fishjamRoomId: null },
    depth: 0,
    overrideAccess: true,
    context: SCHEDULING,
    req,
  })) as unknown as Doc;
  const actor = side ?? 'admin';
  const thread = await readThread(req, source.conversation);
  if (thread) await writeMessage(req, thread, { kind: 'system', body: `Video consultation moved from ${when(source.startsAt)} to ${when(target.startsAt)}.` });
  await recordSchedulingEvent(req, 'appointment.moved', booked, actor, { fromSlot: id, previousStartsAt: source.startsAt });
  await recordSchedulingEvent(req, 'appointment.reopened', reopened, actor);
  return { ok: true, slot: booked, thread, side, closeRoom: typeof source.fishjamRoomId === 'string' ? source.fishjamRoomId : undefined };
}

/**
 * The slot's own time changes (a calendar drag by its advisor or an admin).
 * A booked slot keeps its id, so its customer, thread and Fishjam room stay.
 */
async function moveTime(req: PayloadRequest, me: number | string, id: string, start: Date, end: Date, expected: number): Promise<Outcome> {
  const admin = readRole(req.user) === 'admin';
  const before = await readSlot(req, id);
  if (!before) return refuse(fail(404, 'Not found.'));
  if (!admin && !sameId(relId(before.staff), me)) {
    return sameId(relId(before.customer), me) ? refuse(fail(403, 'Choose another open time to reschedule.')) : refuse(fail(404, 'Not found.'));
  }
  await lockCustomers(req, [relId(before.customer)]);
  await lockSlots(req, [id]);
  const slot = await readSlot(req, id);
  if (!slot) return refuse(fail(404, 'Not found.'));
  const previousCustomer = relId(before.customer);
  const customer = relId(slot.customer);
  const sameCustomer = previousCustomer === undefined ? customer === undefined : sameId(customer, previousCustomer);
  if (revisionOf(slot) !== expected || !sameCustomer) return refuse(stale());
  if (slot.status === 'cancelled') return refuse(fail(409, 'A cancelled consultation cannot move.'));
  const staff = relId(slot.staff);
  await lockAdvisors(req, [staff]);
  const minutes = (end.getTime() - start.getTime()) / 60_000;
  if (!Number.isInteger(minutes) || minutes < MIN_SLOT_MINUTES || minutes > MAX_SLOT_MINUTES) return refuse(fail(400, `A consultation lasts ${MIN_SLOT_MINUTES} to ${MAX_SLOT_MINUTES} minutes.`));
  const now = new Date();
  if (!(start > now)) return refuse(fail(409, 'Choose a time in the future.'));
  if (new Date(String(slot.startsAt)) <= now && slot.status === 'booked') return refuse(fail(409, 'This consultation has already started.'));
  const clash = slot.status === 'booked'
    ? await bookedOverlap(req, { start, end }, { staff: [staff!], customers: customer === undefined ? [] : [customer] }, [id])
    : await bookedOverlap(req, { start, end }, { staff: [staff!] }, [id]);
  if (clash) return refuse(fail(409, 'That time overlaps another consultation.'));
  const updated = (await req.payload.update({
    collection: 'consultation-slots',
    id,
    data: { startsAt: start.toISOString(), endsAt: end.toISOString() },
    depth: 0,
    overrideAccess: true,
    context: SCHEDULING,
    req,
  })) as unknown as Doc;
  const side = sameId(relId(slot.staff), me) ? 'staff' as const : undefined;
  let thread: Doc | undefined;
  if (slot.status === 'booked') {
    thread = await readThread(req, slot.conversation);
    if (thread) await writeMessage(req, thread, { kind: 'system', body: `Video consultation moved from ${when(slot.startsAt)} to ${when(updated.startsAt)}.` });
    await recordSchedulingEvent(req, 'appointment.moved', updated, side ?? 'admin', { previousStartsAt: slot.startsAt });
  }
  return { ok: true, slot: updated, thread, side };
}

/**
 * `POST /consultation-slots/:id/move` `{ expectedRevision, toSlotId, expectedTargetRevision? }` moves a
 * booking to another open time of the same advisor (customer, advisor or
 * admin). `{ expectedRevision, startsAt, endsAt }` changes the slot's own time
 * (its advisor or an admin: the calendar drag and its keyboard form). A stale
 * revision, a taken target or an overlap answers 409 and changes nothing.
 */
const moveEndpoint: Endpoint = {
  path: '/:id/move',
  method: 'post',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const id = routeId(req);
    if (id === undefined) return fail(404, 'Not found.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const expected = readExpectedRevision(parsed.value.expectedRevision);
    if (expected === undefined || expected === null) return fail(400, 'expectedRevision is required: send the revision you loaded.');
    const { toSlotId, startsAt, endsAt, expectedTargetRevision } = parsed.value;
    let work: () => Promise<Outcome>;
    if (toSlotId !== undefined) {
      const target = typeof toSlotId === 'number' ? String(toSlotId) : toSlotId;
      if (typeof target !== 'string' || !MOVE_ID.test(target) || startsAt !== undefined || endsAt !== undefined) return fail(400, 'Send toSlotId, or startsAt and endsAt.');
      const expectedTarget = readExpectedRevision(expectedTargetRevision);
      if (expectedTarget === null) return fail(400, 'expectedTargetRevision must be a whole number.');
      work = () => moveToSlot(req, me, id, target, expected, expectedTarget);
    } else {
      if (expectedTargetRevision !== undefined) return fail(400, 'expectedTargetRevision requires toSlotId.');
      const start = new Date(typeof startsAt === 'string' ? startsAt : Number.NaN);
      const end = new Date(typeof endsAt === 'string' ? endsAt : Number.NaN);
      if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return fail(400, 'Send toSlotId, or startsAt and endsAt as ISO times.');
      work = () => moveTime(req, me, id, start, end, expected);
    }
    const outcome = await inTransaction(req, work);
    if (!outcome.ok) return outcome.response;
    const env = readFishjamEnv(process.env);
    if (env && outcome.closeRoom) await closeConsultationRoom(env, outcome.closeRoom).catch((error: unknown) => req.payload.logger.warn({ err: error }, `inbox: Fishjam room for slot ${id} was not closed`));
    if (outcome.thread) pushToOtherSide(req, outcome.thread, outcome.side);
    const [view] = await slotViews(req, [outcome.slot]);
    return json({ slot: view });
  },
};

export type SeriesSkip = { day: string; reason: 'gap' | 'past' | 'overlap' };

/**
 * The instants of a weekly offer: `time` on each chosen weekday in
 * `timeZone`, from `firstDay` for `weeks` weeks. A day whose wall time falls
 * in a spring-forward gap is skipped and reported; a fall-back fold takes the
 * first of the two readings, which is what the advisor's calendar shows first.
 */
export function planSeries(input: { firstDay: string; time: string; timeZone: string; weeks: number; weekdays: number[]; minutes: number }): { starts: { day: string; start: Date; end: Date; fold: boolean }[]; skipped: SeriesSkip[] } {
  const starts: { day: string; start: Date; end: Date; fold: boolean }[] = [];
  const skipped: SeriesSkip[] = [];
  for (let offset = 0; offset < input.weeks * 7; offset++) {
    const day = addCalendarDays(input.firstDay, offset);
    if (!input.weekdays.includes(new Date(`${day}T12:00:00Z`).getUTCDay())) continue;
    const found = zonedInstants(day, input.time, input.timeZone);
    if (found.kind === 'gap' || found.kind === 'invalid') {
      skipped.push({ day, reason: 'gap' });
      continue;
    }
    const start = found.kind === 'fold' ? found.earlier : found.instant;
    starts.push({ day, start, end: new Date(start.getTime() + input.minutes * 60_000), fold: found.kind === 'fold' });
  }
  return { starts, skipped };
}

/**
 * `POST /consultation-slots/series`
 * `{ timeZone, firstDay, time, minutes, weeks, weekdays?, note?, staff? }`:
 * an advisor (or an admin naming `staff`) offers one wall-clock time weekly.
 * Days in a DST gap, in the past or overlapping the advisor's existing slots
 * are skipped and listed; the rest are created together under the advisor lock.
 */
const seriesEndpoint: Endpoint = {
  path: '/series',
  method: 'post',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const admin = readRole(req.user) === 'admin';
    if (!admin && !userHasRole(req.user, ADVISOR_ROLES)) return fail(403, 'Only advisors offer consultation times.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.value;
    const timeZone = typeof body.timeZone === 'string' ? body.timeZone : '';
    const firstDay = typeof body.firstDay === 'string' ? body.firstDay : '';
    const time = typeof body.time === 'string' ? body.time : '';
    const minutes = Number(body.minutes);
    const weeks = Number(body.weeks);
    const weekdays = body.weekdays === undefined ? [new Date(`${firstDay}T12:00:00Z`).getUTCDay()] : body.weekdays;
    const note = body.note === undefined || body.note === '' ? undefined : text(body.note, 240);
    if (!isTimeZone(timeZone)) return fail(400, 'timeZone must be an IANA time zone, such as America/New_York.');
    if (zonedInstants(firstDay, '12:00', timeZone).kind === 'invalid') return fail(400, 'firstDay must be a date as YYYY-MM-DD.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return fail(400, 'time must be HH:MM on a 24-hour clock.');
    if (!Number.isInteger(minutes) || minutes < MIN_SLOT_MINUTES || minutes > MAX_SLOT_MINUTES) return fail(400, `A consultation lasts ${MIN_SLOT_MINUTES} to ${MAX_SLOT_MINUTES} minutes.`);
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > MAX_SERIES_WEEKS) return fail(400, `weeks must be 1 to ${MAX_SERIES_WEEKS}.`);
    if (!Array.isArray(weekdays) || weekdays.length === 0 || weekdays.length > 7 || !weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)) return fail(400, 'weekdays must list days 0 (Sunday) to 6.');
    if (body.note !== undefined && body.note !== '' && note === undefined) return fail(400, 'The note is at most 240 characters.');
    let staff: number | string = me;
    if (admin && body.staff === undefined) return fail(400, 'Name the advisor (staff) this series is for.');
    if (admin) {
      const named = await req.payload.findByID({ collection: 'users', id: body.staff as number, depth: 0, overrideAccess: true, req }).catch(() => null);
      if (!named || !userHasRole(named, ADVISOR_ROLES)) return fail(400, 'staff must be an advisor.');
      staff = named.id;
    }
    const plan = planSeries({ firstDay, time, timeZone, weeks, weekdays: weekdays as number[], minutes });
    if (plan.starts.length > MAX_SERIES_SLOTS) return fail(400, `One series creates at most ${MAX_SERIES_SLOTS} times.`);
    const seriesId = crypto.randomUUID();
    const outcome = await inTransaction(req, async () => {
      await lockAdvisors(req, [staff]);
      const created: Doc[] = [];
      const skipped = [...plan.skipped];
      const now = Date.now();
      for (const { day, start, end } of plan.starts) {
        if (start.getTime() <= now) {
          skipped.push({ day, reason: 'past' });
          continue;
        }
        if (await advisorOverlap(req, staff, { start, end })) {
          skipped.push({ day, reason: 'overlap' });
          continue;
        }
        created.push((await req.payload.create({
          collection: 'consultation-slots',
          data: { staff: staff as number, startsAt: start.toISOString(), endsAt: end.toISOString(), note, seriesId },
          depth: 0,
          overrideAccess: true,
          context: SCHEDULING,
          req,
        })) as unknown as Doc);
      }
      return { created, skipped: skipped.sort((a, b) => a.day.localeCompare(b.day)) };
    });
    return json({ seriesId: outcome.created.length ? seriesId : null, slots: await slotViews(req, outcome.created), skipped: outcome.skipped }, outcome.created.length ? 201 : 200);
  },
};

export const consultationEndpoints: Endpoint[] = [openEndpoint, mineEndpoint, seriesEndpoint, bookEndpoint, cancelEndpoint, joinEndpoint, moveOptionsEndpoint, moveEndpoint];
