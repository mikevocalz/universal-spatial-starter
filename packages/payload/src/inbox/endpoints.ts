// The conversation endpoints (W8, docs/adr/0006-messaging-transport.md).
// Mounted on the conversations collection at /payload-api/conversations/*.
// Every one takes the actor from the session and checks that they are a
// participant before reading or writing; writes run with overrideAccess only
// after that check.
import { waitUntil } from '@vercel/functions';
import type { Endpoint, PayloadRequest, Where } from 'payload';
import { readRole, readUserId, userHasRole } from '../access/roles.ts';
import { relId, sameId, sideOf } from './access.ts';
import { messageCursorFilter, parseMessageCursor, type MessageCursor } from './cursor.ts';
import { ago, fail, inTransaction, json, overLimit, readBody, routeId, text } from './http.ts';
import { ADVISOR_ROLES, ASSIGN_ROLES, MAX_MESSAGES_PER_MINUTE, MAX_OPEN_THREADS_PER_CUSTOMER, MAX_THREADS_STARTED_PER_HOUR, MAX_MESSAGE_LENGTH, MAX_SUBJECT_LENGTH, MESSAGE_PAGE_SIZE, PREVIEW_LENGTH, TOPIC_ROLE, TOPICS, type Topic } from './limits.ts';
import { pushToUser } from './push.ts';
import { conversationViews, messageViews } from './views.ts';

type Doc = Record<string, unknown>;

/** The conversation `id` and the reader's side, or the error response to send. */
export async function loadThread(req: PayloadRequest, id: string | undefined): Promise<{ ok: true; doc: Doc; side: 'customer' | 'staff' } | { ok: false; response: Response }> {
  if (readUserId(req.user) === undefined) return { ok: false, response: fail(401, 'Sign in first.') };
  if (id === undefined) return { ok: false, response: fail(404, 'Not found.') };
  const doc = (await req.payload.findByID({ collection: 'conversations', id, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null;
  // Not found and not yours answer the same, so ids cannot be probed.
  const side = doc ? sideOf(req.user, { customer: doc.customer, staff: doc.staff }) : undefined;
  if (!doc || side === undefined) return { ok: false, response: fail(404, 'Not found.') };
  return { ok: true, doc, side };
}

function preview(body: string): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  return flat.length > PREVIEW_LENGTH ? `${flat.slice(0, PREVIEW_LENGTH - 1)}…` : flat;
}

/**
 * Writes one message and moves the thread's last-message fields, in one
 * transaction with the caller's other writes. `authorSide` marks that side
 * as having read up to this message.
 */
export async function writeMessage(
  req: PayloadRequest,
  thread: Doc,
  data: { author?: number | string; authorSide?: 'customer' | 'staff'; kind: string; body?: string; product?: number | string; quote?: number | string; roomProject?: number | string },
): Promise<Doc> {
  const message = await req.payload.create({
    collection: 'messages',
    data: {
      conversation: thread.id as number,
      author: data.author as number | undefined,
      kind: data.kind as 'text',
      body: data.body,
      product: data.product as number | undefined,
      quote: data.quote as number | undefined,
      roomProject: data.roomProject as number | undefined,
    },
    depth: 0,
    overrideAccess: true,
    req,
  });
  const at = String(message.createdAt ?? new Date().toISOString());
  const summary = data.body ? preview(data.body) : data.kind === 'product' ? 'Shared a product' : data.kind === 'room' ? 'Shared a room project' : data.kind === 'quote' ? 'Sent a quote' : '';
  await req.payload.update({
    collection: 'conversations',
    id: thread.id as number,
    data: {
      lastMessageAt: at,
      lastMessagePreview: summary,
      ...(data.authorSide === 'customer' ? { customerReadAt: at } : data.authorSide === 'staff' ? { staffReadAt: at } : {}),
    },
    depth: 0,
    overrideAccess: true,
    req,
  });
  return message;
}

/**
 * Tells the other participant that the thread has something new. After
 * commit, off the response path (waitUntil on Vercel), and never fails the
 * write. The push names no content: a device token that moved to the wrong
 * account, or a lock screen someone else reads, shows only that a message
 * arrived. The app opens the thread from `conversationId`.
 */
export function pushToOtherSide(req: PayloadRequest, thread: Doc, fromSide: 'customer' | 'staff' | undefined): void {
  const recipients = fromSide === 'customer' ? [thread.staff] : fromSide === 'staff' ? [thread.customer] : [thread.customer, thread.staff];
  const sends = recipients
    .map(relId)
    .filter((id): id is number | string => id !== undefined)
    .map((id) => pushToUser(req.payload, id, { title: 'ATELIER', body: 'You have a new message in your Inbox.', data: { conversationId: String(thread.id) } }));
  waitUntil(Promise.all(sends));
}

/** The advisor of `role` with the fewest open threads, or `undefined` when there is none. */
async function leastBusyAdvisor(req: PayloadRequest, role: (typeof ADVISOR_ROLES)[number]): Promise<number | string | undefined> {
  const advisors = await req.payload.find({ collection: 'users', where: { and: [
    { role: { equals: role } }, { email: { not_in: ['design-consultations@atelier.example.invalid', 'sales-consultations@atelier.example.invalid'] } },
  ] }, limit: 50, depth: 0, overrideAccess: true, req });
  let best: { id: number | string; open: number } | undefined;
  for (const advisor of advisors.docs) {
    const { totalDocs } = await req.payload.count({ collection: 'conversations', where: { and: [{ staff: { equals: advisor.id } }, { status: { equals: 'open' } }] }, overrideAccess: true, req });
    if (best === undefined || totalDocs < best.open) best = { id: advisor.id, open: totalDocs };
  }
  return best?.id;
}

/**
 * `POST /conversations/start` `{ topic, subject, body, customerId? }`.
 * A customer opens a thread and the least busy advisor for the topic takes
 * it. An advisor may open one with a customer by id; they take it themselves.
 */
const startEndpoint: Endpoint = {
  path: '/start',
  method: 'post',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const { value } = parsed;
    const topic = (TOPICS as readonly string[]).includes(String(value.topic)) ? (value.topic as Topic) : undefined;
    const subject = text(value.subject, MAX_SUBJECT_LENGTH);
    const body = text(value.body, MAX_MESSAGE_LENGTH);
    if (topic === undefined) return fail(400, 'Choose sales or design.');
    if (subject === undefined) return fail(400, `Add a subject of up to ${MAX_SUBJECT_LENGTH} characters.`);
    if (body === undefined) return fail(400, `Write a message of up to ${MAX_MESSAGE_LENGTH} characters.`);

    const role = readRole(req.user);
    let customer: number | string;
    let staff: number | string | undefined;
    if (role === 'customer') {
      const limited =
        (await overLimit(req, 'conversations', { and: [{ customer: { equals: me } }, { createdAt: { greater_than: ago(60 * 60_000) } }] }, MAX_THREADS_STARTED_PER_HOUR, 'You have started several conversations in the last hour. Reply in one of them, or try again later.')) ??
        (await overLimit(req, 'conversations', { and: [{ customer: { equals: me } }, { status: { equals: 'open' } }] }, MAX_OPEN_THREADS_PER_CUSTOMER, 'You have many open conversations. Reply in one of them instead.'));
      if (limited) return limited;
      customer = me;
      staff = await leastBusyAdvisor(req, TOPIC_ROLE[topic]);
    } else if (userHasRole(req.user, ['sales-rep', 'admin'])) {
      // Sales reps and admins already read every customer (collections/Users.ts),
      // so naming one by id reveals nothing new. Designers reach customers
      // through threads the customer opened or a booking.
      const limited = await overLimit(req, 'conversations', { and: [{ staff: { equals: me } }, { createdAt: { greater_than: ago(60 * 60_000) } }] }, 60, 'Too many new conversations in the last hour.');
      if (limited) return limited;
      const customerId = typeof value.customerId === 'string' || typeof value.customerId === 'number' ? String(value.customerId) : undefined;
      if (customerId === undefined) return fail(400, 'Choose the customer to write to.');
      const target = await req.payload.findByID({ collection: 'users', id: customerId, depth: 0, overrideAccess: true, req }).catch(() => null);
      if (!target || readRole(target) !== 'customer') return fail(404, 'No customer has that id.');
      customer = target.id;
      staff = me;
    } else {
      return fail(403, 'Sales reps and admins open conversations with customers; designers reply in the customer’s thread.');
    }

    const result = await inTransaction(req, async () => {
      const thread = await req.payload.create({
        collection: 'conversations',
        data: { subject, topic, customer: customer as number, staff: staff as number | undefined, status: 'open' },
        depth: 0,
        overrideAccess: true,
        req,
      });
      await writeMessage(req, thread, { author: me, authorSide: role === 'customer' ? 'customer' : 'staff', kind: 'text', body });
      return thread;
    });
    pushToOtherSide(req, { ...result, staff, customer }, role === 'customer' ? 'customer' : 'staff');
    const [view] = await conversationViews(req, [{ ...result, lastMessageAt: new Date().toISOString() }], me);
    return json({ conversation: view }, 201);
  },
};

/** `GET /conversations/inbox`: the reader's threads, newest activity first. */
const inboxEndpoint: Endpoint = {
  path: '/inbox',
  method: 'get',
  handler: async (req) => {
    const me = readUserId(req.user);
    if (me === undefined) return fail(401, 'Sign in first.');
    const where: Where = readRole(req.user) === 'admin' ? {} : { or: [{ customer: { equals: me } }, { staff: { equals: me } }] };
    const found = await req.payload.find({ collection: 'conversations', where, sort: '-lastMessageAt', limit: 100, depth: 0, overrideAccess: true, req });
    return json({ conversations: await conversationViews(req, found.docs, me) });
  },
};

/** `GET /conversations/:id/summary`: one thread's header. */
const threadEndpoint: Endpoint = {
  path: '/:id/summary',
  method: 'get',
  handler: async (req) => {
    const thread = await loadThread(req, routeId(req));
    if (!thread.ok) return thread.response;
    const [view] = await conversationViews(req, [thread.doc], readUserId(req.user)!);
    return json({ conversation: view });
  },
};

/**
 * Up to {@link MESSAGE_PAGE_SIZE} messages, oldest first. Timestamp + row ID
 * gives forward replay and history the same stable order when times tie.
 */
export async function readMessages(req: PayloadRequest, conversationId: unknown, options: { after?: MessageCursor; before?: MessageCursor }): Promise<Doc[]> {
  const and: Where[] = [{ conversation: { equals: conversationId } }];
  if (options.after) and.push(messageCursorFilter(options.after, 'after'));
  if (options.before) and.push(messageCursorFilter(options.before, 'before'));
  const found = await req.payload.find({
    collection: 'messages',
    where: { and },
    // Forward from a cursor reads oldest first; history and the first page read newest first.
    sort: options.after ? ['createdAt', 'id'] : ['-createdAt', '-id'],
    limit: MESSAGE_PAGE_SIZE,
    depth: 0,
    overrideAccess: true,
    req,
  });
  const docs = found.docs;
  return options.after ? docs : docs.reverse();
}

/** `GET /conversations/:id/messages?after=&before=`. */
const messagesEndpoint: Endpoint = {
  path: '/:id/messages',
  method: 'get',
  handler: async (req) => {
    const readStartedAt = new Date(Date.now() - 1).toISOString();
    const thread = await loadThread(req, routeId(req));
    if (!thread.ok) return thread.response;
    const docs = await readMessages(req, thread.doc.id, { after: parseMessageCursor(req.query?.after), before: parseMessageCursor(req.query?.before) });
    return json({ messages: await messageViews(req, docs), hasMore: docs.length === MESSAGE_PAGE_SIZE, readStartedAt });
  },
};

/**
 * The id of a room project the sender may share into this thread, or
 * `undefined`. It is read as the sender (a customer reads their own, an
 * advisor any), and it must belong to the thread's customer: the thread is
 * theirs, so nobody else's room is put in front of them.
 */
export async function shareableRoom(req: PayloadRequest, value: unknown, customer: unknown): Promise<number | string | undefined> {
  const id = typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
  if (id === undefined || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return undefined;
  const room = (await req.payload.findByID({ collection: 'room-projects', id, depth: 0, overrideAccess: false, user: req.user, req }).catch(() => null)) as Doc | null;
  if (!room || !sameId(relId(room.owner), relId(customer))) return undefined;
  return room.id as number | string;
}

/**
 * `POST /conversations/:id/messages` with one of
 * `{ body }`, `{ body?, product: id }` or `{ body?, room: roomProjectId }`.
 * Quote cards are written by POST /quotes/build, never here.
 */
const postMessageEndpoint: Endpoint = {
  path: '/:id/messages',
  method: 'post',
  handler: async (req) => {
    const thread = await loadThread(req, routeId(req));
    if (!thread.ok) return thread.response;
    if (thread.doc.status === 'closed') return fail(409, 'This conversation is closed.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const { value } = parsed;
    const body = value.body === undefined || value.body === '' ? undefined : text(value.body, MAX_MESSAGE_LENGTH);
    if (value.body !== undefined && value.body !== '' && body === undefined) return fail(400, `A message is at most ${MAX_MESSAGE_LENGTH} characters.`);

    let kind = 'text';
    let product: number | string | undefined;
    let roomProject: number | string | undefined;
    if (value.product !== undefined) {
      const productId = typeof value.product === 'string' || typeof value.product === 'number' ? String(value.product) : '';
      // Read as the sender, so a customer can share only what they can see.
      const found = await req.payload.findByID({ collection: 'products', id: productId, depth: 0, overrideAccess: false, user: req.user, req }).catch(() => null);
      if (!found) return fail(400, 'That product is not available.');
      kind = 'product';
      product = found.id;
    } else if (value.room !== undefined) {
      roomProject = await shareableRoom(req, value.room, thread.doc.customer);
      if (roomProject === undefined) return fail(400, 'That room project is not available in this conversation.');
      kind = 'room';
    } else if (body === undefined) {
      return fail(400, 'Write a message first.');
    }

    const me = readUserId(req.user)!;
    const limited = await overLimit(req, 'messages', { and: [{ author: { equals: me } }, { createdAt: { greater_than: ago(60_000) } }] }, MAX_MESSAGES_PER_MINUTE, 'You are sending messages quickly. Wait a moment and send again.');
    if (limited) return limited;
    const message = await inTransaction(req, () => writeMessage(req, thread.doc, { author: me, authorSide: thread.side, kind, body, product, roomProject }));
    pushToOtherSide(req, thread.doc, thread.side);
    const [view] = await messageViews(req, [message]);
    return json({ message: view }, 201);
  },
};

/** `POST /conversations/:id/read`: marks the thread read for the reader's side. */
const readEndpoint: Endpoint = {
  path: '/:id/read',
  method: 'post',
  handler: async (req) => {
    const thread = await loadThread(req, routeId(req));
    if (!thread.ok) return thread.response;
    const at = new Date().toISOString();
    await req.payload.update({
      collection: 'conversations',
      id: thread.doc.id as number,
      data: thread.side === 'customer' ? { customerReadAt: at } : { staffReadAt: at },
      depth: 0,
      overrideAccess: true,
      req,
    });
    return json({ readAt: at });
  },
};

/** `POST /conversations/:id/assign` `{ staffId }`: admin and ops hand a thread to another advisor. */
const assignEndpoint: Endpoint = {
  path: '/:id/assign',
  method: 'post',
  handler: async (req) => {
    if (!userHasRole(req.user, ASSIGN_ROLES)) return fail(403, 'Only admin and ops reassign conversations.');
    const id = routeId(req);
    const doc = id === undefined ? null : await req.payload.findByID({ collection: 'conversations', id, depth: 0, overrideAccess: true, req }).catch(() => null);
    if (!doc) return fail(404, 'Not found.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const staffId = typeof parsed.value.staffId === 'string' || typeof parsed.value.staffId === 'number' ? String(parsed.value.staffId) : undefined;
    const advisor = staffId === undefined ? null : await req.payload.findByID({ collection: 'users', id: staffId, depth: 0, overrideAccess: true, req }).catch(() => null);
    if (!advisor || !userHasRole(advisor, ADVISOR_ROLES)) return fail(400, 'Choose a sales rep or designer.');
    if (sameId(relId(doc.staff), advisor.id)) return json({ ok: true });
    await inTransaction(req, async () => {
      await req.payload.update({ collection: 'conversations', id: doc.id, data: { staff: advisor.id, staffReadAt: null }, depth: 0, overrideAccess: true, req });
      // Quotes follow the thread, so the new advisor can withdraw the old ones.
      await req.payload.update({ collection: 'quotes', where: { conversation: { equals: doc.id } }, data: { staff: advisor.id }, depth: 0, overrideAccess: true, req });
      await writeMessage(req, doc, { kind: 'system', body: `${String(advisor.name ?? 'A new advisor')} has joined the conversation.` });
    });
    return json({ ok: true });
  },
};

export const conversationEndpoints: Endpoint[] = [startEndpoint, inboxEndpoint, threadEndpoint, messagesEndpoint, postMessageEndpoint, readEndpoint, assignEndpoint];
