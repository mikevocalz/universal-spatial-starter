// Consultation endpoints (W8), mounted on the consultation-slots collection:
//   GET  /consultation-slots/open      future open slots, with advisor names
//   GET  /consultation-slots/mine      the reader's bookings (either side)
//   POST /consultation-slots/:id/book  a customer books an open slot
//   POST /consultation-slots/:id/cancel either participant cancels
//   POST /consultation-slots/:id/join  a booked participant gets a Fishjam peer token
// The booking posts into a conversation between the customer and the
// advisor, so the call and its follow-up quote share one thread.
import type { Endpoint, PayloadRequest, Where } from 'payload';
import { readRole, readUserId } from '../access/roles.ts';
import { relId, sameId } from './access.ts';
import { pushToOtherSide, writeMessage } from './endpoints.ts';
import { closeConsultationRoom, joinConsultationRoom, readFishjamEnv } from './fishjam.ts';
import { fail, inTransaction, json, lockKey, overLimit, readBody, routeId, text } from './http.ts';
import { JOIN_EARLY_MINUTES, MAX_ACTIVE_BOOKINGS_PER_CUSTOMER, TOPICS, type Topic } from './limits.ts';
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
      const advisors = await req.payload.find({ collection: 'users', where: { role: { equals: role } }, limit: 100, depth: 0, overrideAccess: true, req });
      if (advisors.docs.length === 0) return json({ slots: [] });
      and.push({ staff: { in: advisors.docs.map((doc) => doc.id) } });
    }
    const found = await req.payload.find({ collection: 'consultation-slots', where: { and }, sort: 'startsAt', limit: 60, depth: 0, overrideAccess: true, req });
    return json({ slots: await slotViews(req, found.docs as unknown as Doc[]) });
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
    return json({ slots: await slotViews(req, found.docs as unknown as Doc[]) });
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
  if (found.docs[0]) return found.docs[0] as unknown as Doc;
  const advisor = await req.payload.findByID({ collection: 'users', id: staff, depth: 0, overrideAccess: true, req });
  const topic = readRole(advisor) === 'designer' ? 'design' : 'sales';
  return (await req.payload.create({
    collection: 'conversations',
    data: { subject, topic, customer: customer as number, staff: staff as number, status: 'open' },
    depth: 0,
    overrideAccess: true,
    req,
  })) as unknown as Doc;
}

const when = (iso: unknown) =>
  new Date(String(iso)).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' });

/**
 * `POST /consultation-slots/:id/book` `{ note? }`: books an open future slot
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

    const outcome = await inTransaction(req, async () => {
      // Every booking takes these locks in this order. A slot-only lock also
      // coordinates cancel/join, but cannot protect one person across slot IDs.
      await lockKey(req, `consultation-customer:${me}`);
      await lockKey(req, `slot:${id}`);
      const slot = (await req.payload.findByID({ collection: 'consultation-slots', id, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null;
      if (!slot) return { ok: false as const, response: fail(404, 'Not found.') };
      if (slot.status !== 'open') return { ok: false as const, response: fail(409, 'Someone else just booked this time. Choose another.') };
      const staff = relId(slot.staff);
      if (staff === undefined) return { ok: false as const, response: fail(409, 'This advisor is no longer available. Choose another time.') };
      await lockKey(req, `consultation-advisor:${staff}`);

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
      const conflict = await req.payload.find({
        collection: 'consultation-slots',
        where: { and: [
          { status: { equals: 'booked' } },
          { startsAt: { less_than: end.toISOString() } },
          { endsAt: { greater_than: start.toISOString() } },
          { or: [{ staff: { equals: staff } }, { customer: { equals: me } }] },
        ] },
        limit: 1,
        depth: 0,
        pagination: false,
        select: { id: true },
        overrideAccess: true,
        req,
      });
      if (conflict.docs.length !== 0) return { ok: false as const, response: fail(409, 'This time overlaps another consultation. Choose another.') };
      const thread = await threadFor(req, me, staff, 'Video consultation');
      const updated = (await req.payload.update({
        collection: 'consultation-slots',
        id,
        data: { status: 'booked', customer: me as number, conversation: thread.id as number, customerNote: note ?? null },
        depth: 0,
        overrideAccess: true,
        req,
      })) as unknown as Doc;
      await writeMessage(req, thread, { kind: 'system', body: `Video consultation booked for ${when(slot.startsAt)}.` });
      return { ok: true as const, slot: updated, thread };
    });
    if (!outcome.ok) return outcome.response;
    pushToOtherSide(req, outcome.thread, 'customer');
    const [view] = await slotViews(req, [outcome.slot]);
    return json({ slot: view }, 201);
  },
};

/**
 * `POST /consultation-slots/:id/cancel`. A customer's cancel reopens the time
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
    const outcome = await inTransaction(req, async () => {
      await lockKey(req, `slot:${id}`);
      const slot = (await req.payload.findByID({ collection: 'consultation-slots', id, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null;
      const side: 'customer' | 'staff' | undefined = slot === null ? undefined : sameId(relId(slot.customer), me) ? 'customer' : sameId(relId(slot.staff), me) ? 'staff' : undefined;
      if (!slot || side === undefined) return { ok: false as const, response: fail(404, 'Not found.') };
      if (slot.status === 'cancelled') return { ok: true as const, slot, side, thread: undefined };
      if (new Date(String(slot.endsAt)).getTime() < Date.now()) return { ok: false as const, response: fail(409, 'This consultation has already ended.') };
      const reopen = side === 'customer' && new Date(String(slot.startsAt)).getTime() > Date.now();
      const updated = (await req.payload.update({
        collection: 'consultation-slots',
        id,
        data: reopen ? { status: 'open', customer: null, conversation: null, customerPeerId: null, customerNote: null } : { status: 'cancelled' },
        depth: 0,
        overrideAccess: true,
        req,
      })) as unknown as Doc;
      const threadId = relId(slot.conversation);
      const thread = threadId === undefined ? undefined : ((await req.payload.findByID({ collection: 'conversations', id: threadId, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null) ?? undefined;
      if (thread && slot.status === 'booked') await writeMessage(req, thread, { kind: 'system', body: `The video consultation for ${when(slot.startsAt)} was cancelled.` });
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
    if (env === undefined) return fail(503, 'Video calls are not set up on this server yet (FISHJAM_ID and FISHJAM_MANAGEMENT_TOKEN).');

    const outcome = await inTransaction(req, async () => {
      // One join at a time per slot, so two first joins share one room.
      await lockKey(req, `slot:${id}`);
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

export const consultationEndpoints: Endpoint[] = [openEndpoint, mineEndpoint, bookEndpoint, cancelEndpoint, joinEndpoint];
