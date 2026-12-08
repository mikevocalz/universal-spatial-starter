// #107: transactional consultation moves, calendar drags, recurring offers and
// the scheduling-events outbox, through the registered endpoint handlers on a
// real migrated Postgres. Each request gets its own PayloadRequest, so racing
// requests run on separate transactions and connections, as in production.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Payload, PayloadRequest } from 'payload';
import { applyTestEnv } from '../__tests__/load-config.ts';

const databaseUrl = process.env.ATELIER_TEST_DATABASE_URL;

describe('transactional scheduling on Postgres', { skip: !databaseUrl }, () => {
  let payload: Payload;
  let createRequest: typeof import('payload').createPayloadRequest;
  let sql: typeof import('@payloadcms/db-postgres').sql;
  let handlers: Map<string, (request: PayloadRequest) => Response | Promise<Response>>;

  before(async () => {
    const url = new URL(databaseUrl!);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && /_test$/.test(url.pathname));
    process.env.DATABASE_URL = databaseUrl!;
    applyTestEnv();
    const [payloadModule, adapter, { default: config }, { migrations }, { consultationEndpoints }] = await Promise.all([
      import('payload'), import('@payloadcms/db-postgres'), import('../payload.config.ts'), import('../migrations/index.ts'), import('./consultations.ts'),
    ]);
    createRequest = payloadModule.createPayloadRequest;
    sql = adapter.sql;
    handlers = new Map(consultationEndpoints.map(endpoint => [endpoint.path, endpoint.handler]));
    payload = await payloadModule.getPayload({ config });
    await payload.db.migrate({ migrations: migrations as never });
  });

  after(async () => { await payload?.destroy(); });

  type Role = 'customer' | 'designer' | 'sales-rep' | 'admin';
  type Person = { id: number; role: Role };
  type Slot = { id: number; status: string; revision: number; startsAt: string; endsAt: string; customer: number | null; conversation: number | null; fishjamRoomId?: string | null; seriesId?: string | null };
  const execute = <Row = { id: number }>(query: unknown) =>
    (payload.db as unknown as { drizzle: { execute(query: unknown): Promise<{ rows: Row[] }> } }).drizzle.execute(query);

  async function person(role: Role): Promise<Person> {
    const rows = await execute(sql`
      INSERT INTO "payload"."users" ("name", "email", "role")
      VALUES ('Scheduling Testing', ${`scheduling-${crypto.randomUUID()}@example.invalid`}, ${role})
      RETURNING id
    `);
    return { id: rows.rows[0]!.id, role };
  }

  async function offer(staff: Person, start: Date, minutes = 30): Promise<number> {
    const rows = await execute(sql`
      INSERT INTO "payload"."consultation_slots" ("staff_id", "starts_at", "ends_at")
      VALUES (${staff.id}, ${start.toISOString()}, ${new Date(start.getTime() + minutes * 60_000).toISOString()})
      RETURNING id
    `);
    return rows.rows[0]!.id;
  }

  async function call(path: string, user: Person | undefined, body?: Record<string, unknown>, id?: number): Promise<Response> {
    const route = '/' + (id === undefined ? path.replace(/^\//, '') : path.replace(':id', String(id)).replace(/^\//, ''));
    const req = await createRequest({
      payload,
      req: new Request('http://localhost:3000/payload-api/consultation-slots' + route, {
        method: path === '/:id/move-options' ? 'GET' : 'POST',
        headers: body ? { 'content-type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
      }),
    });
    if (id !== undefined) req.routeParams = { id: String(id) };
    req.user = user ? { ...user, collection: 'users' } as PayloadRequest['user'] : null;
    return await handlers.get(path)!(req);
  }

  const book = (id: number, user: Person) => call('/:id/book', user, {}, id);
  const move = (id: number, user: Person | undefined, body: Record<string, unknown>) => call('/:id/move', user, body, id);
  const read = async (id: number) => (await payload.findByID({ collection: 'consultation-slots', id, depth: 0, overrideAccess: true })) as unknown as Slot;
  const events = async (slot: number) => (await payload.find({
    collection: 'scheduling-events', where: { or: [{ slot: { equals: slot } }, { fromSlot: { equals: slot } }] }, sort: 'createdAt', depth: 0, overrideAccess: true, pagination: false,
  })).docs as unknown as { type: string; slot: number; fromSlot: number | null; revision: number; customer: number | null; occurrenceKey: string }[];
  const later = (hours: number) => new Date(Date.now() + (72 + hours) * 60 * 60_000);
  const texts = (responses: Response[]) => Promise.all(responses.map(response => response.clone().text())).then(values => values.join('\n'));

  async function booked(staff: Person, customer: Person, start: Date): Promise<Slot> {
    const id = await offer(staff, start);
    const response = await book(id, customer);
    assert.equal(response.status, 201, await response.text());
    return await read(id);
  }

  it('lets one of two simultaneous moves into the same open time win and keeps the loser where it was', async () => {
    const [staff, alice, bob] = await Promise.all([person('designer'), person('customer'), person('customer')]);
    const [a, b] = await Promise.all([booked(staff, alice, later(0)), booked(staff, bob, later(1))]);
    const target = await offer(staff, later(2));
    const results = await Promise.all([
      move(a.id, alice, { toSlotId: target, expectedRevision: a.revision }),
      move(b.id, bob, { toSlotId: target, expectedRevision: b.revision }),
    ]);
    assert.deepEqual(results.map(response => response.status).sort(), [200, 409], await texts(results));
    const after = await read(target);
    assert.equal(after.status, 'booked');
    const winner = after.customer === alice.id ? a : b;
    const loser = winner === a ? b : a;
    assert.deepEqual(await read(winner.id).then(slot => [slot.status, slot.customer]), ['open', null]);
    const kept = await read(loser.id);
    assert.deepEqual([kept.status, kept.customer, kept.revision], ['booked', loser.customer, loser.revision]);
    // One booked consultation per customer: the move never left a gap or a double.
    const outcomes = await events(target);
    assert.deepEqual(outcomes.map(event => [event.type, event.fromSlot]), [['appointment.moved', winner.id]]);
  });

  it('serializes a move against a new booking of the same open time', async () => {
    const [staff, mover, booker] = await Promise.all([person('sales-rep'), person('customer'), person('customer')]);
    const source = await booked(staff, mover, later(3));
    const target = await offer(staff, later(4));
    const results = await Promise.all([move(source.id, mover, { toSlotId: target, expectedRevision: source.revision }), book(target, booker)]);
    assert.equal(results.filter(response => response.status === 409).length, 1, await texts(results));
    const [left, right] = await Promise.all([read(source.id), read(target)]);
    if (right.customer === mover.id) assert.deepEqual([left.status, left.customer], ['open', null]);
    else assert.deepEqual([right.customer, left.status, left.customer], [booker.id, 'booked', mover.id]);
  });

  it('answers a stale revision with 409 and changes nothing', async () => {
    const [staff, customer] = await Promise.all([person('designer'), person('customer')]);
    const source = await booked(staff, customer, later(5));
    const target = await offer(staff, later(6));
    const stale = await move(source.id, customer, { toSlotId: target, expectedRevision: source.revision - 1 });
    assert.equal(stale.status, 409);
    assert.match(await stale.text(), /changed since you loaded it/);
    assert.equal((await move(source.id, customer, { toSlotId: target })).status, 400);
    const [left, right] = await Promise.all([read(source.id), read(target)]);
    assert.deepEqual([left.status, left.revision, right.status, right.revision], ['booked', source.revision, 'open', 0]);
  });

  it('lists only the owner’s same-advisor times and rejects a destination that changed after selection', async () => {
    const [staff, customer, outsider, otherStaff] = await Promise.all([person('designer'), person('customer'), person('customer'), person('designer')]);
    const source = await booked(staff, customer, later(50));
    const target = await offer(staff, later(51));
    await offer(otherStaff, later(52));
    const options = (viewer: Person | undefined) => call('/:id/move-options', viewer, undefined, source.id);
    assert.equal((await options(undefined)).status, 401);
    assert.equal((await options(outsider)).status, 404);
    assert.equal((await options(staff)).status, 404);
    const offered = await options(customer);
    assert.equal(offered.status, 200);
    assert.equal(offered.headers.get('cache-control'), 'private, no-store');
    const { slots } = await offered.json() as { slots: { id: string; startsAt: string; endsAt: string; revision: number }[] };
    const current = await read(target);
    assert.deepEqual(slots, [{ id: String(target), startsAt: current.startsAt, endsAt: current.endsAt, revision: current.revision }]);
    const newStart = later(54);
    const revised = await move(target, staff, { startsAt: newStart.toISOString(), endsAt: new Date(+newStart + 30 * 60_000).toISOString(), expectedRevision: 0 });
    assert.equal(revised.status, 200, await revised.clone().text());
    const staleDestination = await move(source.id, customer, { toSlotId: target, expectedRevision: source.revision, expectedTargetRevision: 0 });
    assert.equal(staleDestination.status, 409);
    assert.match(await staleDestination.text(), /new time changed/);
    assert.equal((await read(source.id)).status, 'booked');
    const refreshed = await options(customer);
    const [updated] = (await refreshed.json() as { slots: typeof slots }).slots;
    assert.equal(new Date(updated!.startsAt).toISOString(), newStart.toISOString());
    const saved = await move(source.id, customer, { toSlotId: target, expectedRevision: source.revision, expectedTargetRevision: updated!.revision });
    assert.equal(saved.status, 200);
    assert.equal((await read(target)).conversation, source.conversation);
    assert.equal((await read(source.id)).status, 'open');
  });

  it('rolls a failed move back completely: both slots, the thread and the outbox', async () => {
    const [staff, customer] = await Promise.all([person('designer'), person('customer')]);
    const source = await booked(staff, customer, later(7));
    const target = await offer(staff, later(8));
    const before = await events(source.id);
    // A fault after both slot updates: the move's thread message cannot be written.
    await execute(sql.raw(`
      CREATE OR REPLACE FUNCTION payload.scheduling_test_fault() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.body LIKE 'Video consultation moved%' THEN RAISE EXCEPTION 'injected move fault'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER scheduling_test_fault BEFORE INSERT ON payload.messages FOR EACH ROW EXECUTE FUNCTION payload.scheduling_test_fault();
    `));
    try {
      await assert.rejects(Promise.resolve(move(source.id, customer, { toSlotId: target, expectedRevision: source.revision })));
    } finally {
      await execute(sql.raw('DROP TRIGGER scheduling_test_fault ON payload.messages; DROP FUNCTION payload.scheduling_test_fault();'));
    }
    const [left, right] = await Promise.all([read(source.id), read(target)]);
    assert.deepEqual([left.status, left.customer, left.revision], ['booked', customer.id, source.revision]);
    assert.deepEqual([right.status, right.customer, right.revision], ['open', null, 0]);
    assert.deepEqual(await events(source.id), before);
    assert.deepEqual(await events(target), []);
    // The same request succeeds once the fault is gone.
    assert.equal((await move(source.id, customer, { toSlotId: target, expectedRevision: source.revision })).status, 200);
  });

  it('drags a booked slot in time, keeps its Fishjam room, and refuses overlaps across slots', async () => {
    const [staff, alice, bob] = await Promise.all([person('designer'), person('customer'), person('customer')]);
    const a = await booked(staff, alice, later(9));
    const b = await booked(staff, bob, later(10));
    await execute(sql`UPDATE "payload"."consultation_slots" SET "fishjam_room_id" = 'room-under-test' WHERE id = ${a.id}`);
    const onto = new Date(new Date(b.startsAt).getTime() + 15 * 60_000);
    const clash = await move(a.id, staff, { startsAt: onto.toISOString(), endsAt: new Date(onto.getTime() + 30 * 60_000).toISOString(), expectedRevision: a.revision });
    assert.equal(clash.status, 409);
    assert.equal((await read(a.id)).startsAt, a.startsAt);
    const free = later(11);
    const moved = await move(a.id, staff, { startsAt: free.toISOString(), endsAt: new Date(free.getTime() + 45 * 60_000).toISOString(), expectedRevision: a.revision });
    assert.equal(moved.status, 200, await moved.clone().text());
    const view = (await moved.json()) as { slot: { startsAt: string; revision: number; status: string } };
    assert.deepEqual([view.slot.startsAt, view.slot.status, view.slot.revision], [free.toISOString(), 'booked', a.revision + 1]);
    const saved = await read(a.id);
    assert.deepEqual([saved.fishjamRoomId, saved.customer, saved.conversation], ['room-under-test', alice.id, a.conversation]);
    assert.deepEqual((await events(a.id)).map(event => [event.type, event.revision]), [['appointment.booked', a.revision], ['appointment.moved', a.revision + 1]]);
  });

  it('lets only one of two simultaneous drags of different slots take the same time', async () => {
    const [staff, alice, bob] = await Promise.all([person('sales-rep'), person('customer'), person('customer')]);
    const [a, b] = await Promise.all([booked(staff, alice, later(12)), booked(staff, bob, later(13))]);
    const at = later(14);
    const body = (slot: Slot) => ({ startsAt: at.toISOString(), endsAt: new Date(at.getTime() + 30 * 60_000).toISOString(), expectedRevision: slot.revision });
    const results = await Promise.all([move(a.id, staff, body(a)), move(b.id, staff, body(b))]);
    assert.deepEqual(results.map(response => response.status).sort(), [200, 409], await texts(results));
    const saved = await Promise.all([read(a.id), read(b.id)]);
    assert.equal(saved.filter(slot => slot.startsAt === at.toISOString()).length, 1);
  });

  it('gives a stale drag a conflict when two people drag the same slot from the same copy', async () => {
    const [staff, admin, customer] = await Promise.all([person('designer'), person('admin'), person('customer')]);
    const slot = await booked(staff, customer, later(15));
    const times = [later(16), later(17)];
    const results = await Promise.all(times.map((at, index) => move(slot.id, index ? admin : staff, { startsAt: at.toISOString(), endsAt: new Date(at.getTime() + 30 * 60_000).toISOString(), expectedRevision: slot.revision })));
    assert.deepEqual(results.map(response => response.status).sort(), [200, 409], await texts(results));
    assert.equal((await read(slot.id)).revision, slot.revision + 1);
  });

  it('checks who may move what', async () => {
    const [staff, other, customer, stranger] = await Promise.all([person('designer'), person('designer'), person('customer'), person('customer')]);
    const slot = await booked(staff, customer, later(18));
    const target = await offer(staff, later(19));
    const time = { startsAt: later(20).toISOString(), endsAt: new Date(later(20).getTime() + 30 * 60_000).toISOString(), expectedRevision: slot.revision };
    assert.equal((await move(slot.id, undefined, time)).status, 401);
    assert.equal((await move(slot.id, stranger, { toSlotId: target, expectedRevision: slot.revision })).status, 404);
    assert.equal((await move(slot.id, other, time)).status, 404);
    assert.equal((await move(slot.id, customer, time)).status, 403);
    const foreign = await offer(other, later(21));
    assert.equal((await move(slot.id, customer, { toSlotId: foreign, expectedRevision: slot.revision })).status, 409);
    assert.deepEqual(await read(slot.id).then(saved => [saved.status, saved.revision]), ['booked', slot.revision]);
  });

  it('shows a move after a reload, and records cancel and reopen in the outbox', async () => {
    const [staff, customer] = await Promise.all([person('designer'), person('customer')]);
    const source = await booked(staff, customer, later(22));
    const target = await offer(staff, later(23));
    assert.equal((await move(source.id, customer, { toSlotId: target, expectedRevision: source.revision })).status, 200);
    const req = await createRequest({ payload, req: new Request('http://localhost:3000/payload-api/consultation-slots/mine') });
    req.user = { ...customer, collection: 'users' } as PayloadRequest['user'];
    const mine = (await (await handlers.get('/mine')!(req)).json()) as { slots: { id: string; startsAt: string; revision: number }[] };
    const fresh = await read(target);
    assert.deepEqual(mine.slots.map(slot => [slot.id, slot.startsAt, slot.revision]), [[String(target), fresh.startsAt, fresh.revision]]);
    const cancelled = await call('/:id/cancel', customer, { expectedRevision: fresh.revision }, target);
    assert.equal(cancelled.status, 200);
    const outbox = await events(target);
    assert.deepEqual(outbox.map(event => event.type), ['appointment.moved', 'appointment.cancelled', 'appointment.reopened']);
    assert.equal(outbox[1]!.customer, customer.id);
    assert.equal(new Set(outbox.map(event => event.occurrenceKey)).size, outbox.length);
  });

  it('requires the calendar move endpoint for a different day and duration, including for an admin', async () => {
    const [staff, admin, customer] = await Promise.all([person('designer'), person('admin'), person('customer')]);
    const bookedSlot = await booked(staff, customer, later(24));
    const openSlot = await read(await offer(staff, later(25)));
    const user = { ...admin, collection: 'users' } as never;
    const startsAt = later(24 + 27).toISOString(), endsAt = new Date(Date.parse(startsAt) + 45 * 60_000).toISOString();
    assert.notEqual(startsAt.slice(0, 10), bookedSlot.startsAt.slice(0, 10));
    for (const slot of [bookedSlot, openSlot]) {
      await assert.rejects(
        payload.update({ collection: 'consultation-slots', id: slot.id, data: { startsAt, endsAt }, user, overrideAccess: false }),
        (error: { status?: number; message?: string }) => error.status === 409 && /Consultation calendar/.test(error.message ?? ''),
      );
      assert.deepEqual(await read(slot.id).then(current => [current.startsAt, current.revision]), [slot.startsAt, slot.revision]);
    }
    const note = await payload.update({ collection: 'consultation-slots', id: bookedSlot.id, data: { note: 'Bring swatches' }, user, overrideAccess: false });
    assert.equal(note.revision, bookedSlot.revision + 1);
    const saved = await move(bookedSlot.id, admin, { startsAt, endsAt, expectedRevision: note.revision });
    assert.equal(saved.status, 200, await saved.text());
    assert.deepEqual(await read(bookedSlot.id).then(slot => [slot.startsAt, slot.endsAt, slot.revision]),
      [startsAt, endsAt, note.revision + 1]);
    assert.equal((await move(bookedSlot.id, admin, { startsAt, endsAt, expectedRevision: note.revision })).status, 409);
    assert.deepEqual((await events(bookedSlot.id)).map(event => event.type), ['appointment.booked', 'appointment.moved']);
  });

  it('offers a weekly time across DST in the advisor’s zone, skipping the gap and taking the first fold reading', async () => {
    const [staff, customer] = await Promise.all([person('designer'), person('customer')]);
    const year = new Date().getUTCFullYear() + 1;
    const sunday = (month: number, nth: number) => 1 + ((7 - new Date(Date.UTC(year, month, 1)).getUTCDay()) % 7) + (nth - 1) * 7;
    const pad = (n: number) => String(n).padStart(2, '0');
    const spring = `${year}-03-${pad(sunday(2, 2))}`;
    const fall = `${year}-11-${pad(sunday(10, 1))}`;

    assert.equal((await call('/series', customer, { timeZone: 'America/New_York', firstDay: spring, time: '02:30', minutes: 30, weeks: 2 })).status, 403);
    assert.equal((await call('/series', staff, { timeZone: 'Mars/Olympus', firstDay: spring, time: '02:30', minutes: 30, weeks: 2 })).status, 400);
    const admin = await person('admin');
    assert.equal((await call('/series', admin, { timeZone: 'America/New_York', firstDay: spring, time: '09:00', minutes: 30, weeks: 1 })).status, 400);
    assert.equal((await call('/series', admin, { timeZone: 'America/New_York', firstDay: spring, time: '09:00', minutes: 30, weeks: 1, staff: customer.id })).status, 400);

    const gap = await call('/series', staff, { timeZone: 'America/New_York', firstDay: spring, time: '02:30', minutes: 30, weeks: 2 });
    assert.equal(gap.status, 201);
    const springSeries = (await gap.json()) as { seriesId: string; slots: { startsAt: string; revision: number }[]; skipped: { day: string; reason: string }[] };
    assert.deepEqual(springSeries.skipped, [{ day: spring, reason: 'gap' }]);
    // 02:30 EDT (UTC-4) the next Sunday.
    assert.deepEqual(springSeries.slots.map(slot => [slot.startsAt, slot.revision]), [[new Date(Date.UTC(year, 2, sunday(2, 3), 6, 30)).toISOString(), 0]]);

    const fold = await call('/series', staff, { timeZone: 'America/New_York', firstDay: fall, time: '01:30', minutes: 60, weeks: 1 });
    const fallSeries = (await fold.json()) as { slots: { id: string; startsAt: string }[] };
    // The first 01:30 is EDT (05:30Z); the repeated hour is not offered twice.
    assert.deepEqual(fallSeries.slots.map(slot => slot.startsAt), [new Date(Date.UTC(year, 10, sunday(10, 1), 5, 30)).toISOString()]);
    const again = (await (await call('/series', staff, { timeZone: 'America/New_York', firstDay: fall, time: '01:30', minutes: 60, weeks: 1 })).json()) as { seriesId: null; skipped: { reason: string }[] };
    assert.deepEqual([again.seriesId, again.skipped.map(skip => skip.reason)], [null, ['overlap']]);
    const saved = await read(Number(fallSeries.slots[0]!.id));
    assert.equal(typeof saved.seriesId, 'string');
  });

  it('lets the Medusa relay read undispatched events and stamp dispatchedAt, and nothing else', async () => {
    const [staff, customer] = await Promise.all([person('designer'), person('customer')]);
    const slot = await booked(staff, customer, later(26));
    const account = await payload.create({ collection: 'service-accounts', data: { name: 'Medusa relay testing' }, overrideAccess: true });
    const relay = { ...account, collection: 'service-accounts' } as never;
    const pending = await payload.find({ collection: 'scheduling-events', where: { and: [{ slot: { equals: slot.id } }, { dispatchedAt: { exists: false } }] }, depth: 0, user: relay, overrideAccess: false });
    assert.deepEqual(pending.docs.map(doc => [doc.type, doc.customer]), [['appointment.booked', customer.id]]);
    const id = pending.docs[0]!.id;
    const at = new Date().toISOString();
    // The relay may set dispatchedAt; a type or slot in the same write is dropped by field access.
    const stamped = await payload.update({ collection: 'scheduling-events', id, data: { dispatchedAt: at, type: 'appointment.cancelled' }, depth: 0, user: relay, overrideAccess: false });
    assert.deepEqual([stamped.dispatchedAt, stamped.type], [at, 'appointment.booked']);
    const after = await payload.find({ collection: 'scheduling-events', where: { and: [{ slot: { equals: slot.id } }, { dispatchedAt: { exists: false } }] }, depth: 0, user: relay, overrideAccess: false });
    assert.equal(after.docs.length, 0);
    // Customers and advisors never see the log, and only the relay writes it.
    const asCustomer = { ...customer, collection: 'users' } as never;
    await assert.rejects(payload.find({ collection: 'scheduling-events', depth: 0, user: asCustomer, overrideAccess: false }));
    const asAdmin = { ...(await person('admin')), collection: 'users' } as never;
    await assert.rejects(payload.update({ collection: 'scheduling-events', id, data: { dispatchedAt: null }, user: asAdmin, overrideAccess: false }));
  });
});
