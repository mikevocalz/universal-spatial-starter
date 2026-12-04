import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Payload, PayloadRequest } from 'payload';
import { applyTestEnv } from '../__tests__/load-config.ts';

const databaseUrl = process.env.ATELIER_TEST_DATABASE_URL;

describe('consultation booking on Postgres', { skip: !databaseUrl }, () => {
  let payload: Payload;
  let createRequest: typeof import('payload').createPayloadRequest;
  let sql: typeof import('@payloadcms/db-postgres').sql;
  let book: (request: PayloadRequest) => Response | Promise<Response>;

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
    book = consultationEndpoints.find(endpoint => endpoint.path === '/:id/book')!.handler;
    payload = await payloadModule.getPayload({ config });
    await payload.db.migrate({ migrations: migrations as never });
  });

  after(async () => { await payload?.destroy(); });

  type Person = { id: number; role: 'customer' | 'designer' };
  const execute = (query: unknown) => (payload.db as unknown as { drizzle: { execute(query: unknown): Promise<{ rows: { id: number }[] }> } }).drizzle.execute(query);

  async function person(role: Person['role']): Promise<Person> {
    const rows = await execute(sql`
      INSERT INTO "payload"."users" ("name", "email", "role")
      VALUES ('Consultation Testing', ${`consultation-${crypto.randomUUID()}@example.invalid`}, ${role})
      RETURNING id
    `);
    return { id: rows.rows[0]!.id, role };
  }

  async function offer(staff: Person, start: Date, minutes = 30) {
    const rows = await execute(sql`
      INSERT INTO "payload"."consultation_slots" ("staff_id", "starts_at", "ends_at")
      VALUES (${staff.id}, ${start.toISOString()}, ${new Date(start.getTime() + minutes * 60_000).toISOString()})
      RETURNING id
    `);
    return rows.rows[0]!.id;
  }

  async function request(id: number, user?: Person): Promise<Response> {
    const req = await createRequest({ payload, req: new Request('http://localhost:3000/payload-api/consultation-slots/' + id + '/book', { method: 'POST' }) });
    req.routeParams = { id: String(id) };
    req.user = user ? { ...user, collection: 'users' } as PayloadRequest['user'] : null;
    return await book(req);
  }

  const future = (hour: number) => new Date(Date.now() + (48 + hour) * 60 * 60_000);

  it('serializes separate overlapping offers for the same advisor and leaves the loser open', async () => {
    const [staff, alice, bob] = await Promise.all([person('designer'), person('customer'), person('customer')]);
    const start = future(0);
    const ids = await Promise.all([offer(staff, start), offer(staff, new Date(start.getTime() + 15 * 60_000))]);
    const results = await Promise.all([request(ids[0]!, alice), request(ids[1]!, bob)]);
    assert.deepEqual(results.map(response => response.status).sort(), [201, 409], await Promise.all(results.map(response => response.clone().text())).then(values => values.join('\n')));
    const saved = await Promise.all(ids.map(id => payload.findByID({ collection: 'consultation-slots', id, depth: 0, overrideAccess: true })));
    assert.deepEqual(saved.map(slot => slot.status).sort(), ['booked', 'open']);
    assert.equal(saved.find(slot => slot.status === 'open')?.customer ?? null, null);
  });

  it('serializes a customer across different advisors and preserves the active booking cap', async () => {
    const [customer, ...staff] = await Promise.all([person('customer'), ...Array.from({ length: 5 }, () => person('designer'))]);
    const at = future(1);
    const first = await offer(staff[0]!, at);
    const overlap = await offer(staff[1]!, at);
    const bookings = await Promise.all([request(first, customer), request(overlap, customer)]);
    assert.deepEqual(bookings.map(response => response.status).sort(), [201, 409]);
    assert.equal((await request(await offer(staff[2]!, future(2)), customer)).status, 201);
    const extra = await Promise.all([offer(staff[3]!, future(3)), offer(staff[4]!, future(4))]);
    const outcomes = await Promise.all(extra.map(id => request(id, customer)));
    assert.deepEqual(outcomes.map(response => response.status).sort(), [201, 429]);
  });

  it('authorizes customers only and permits adjacent slots across the New York DST fold', async () => {
    const [staff, customer] = await Promise.all([person('designer'), person('customer')]);
    const year = new Date().getUTCFullYear() + 1;
    const firstSundayNovember = 1 + (7 - new Date(Date.UTC(year, 10, 1)).getUTCDay()) % 7;
    const early = new Date(Date.UTC(year, 10, firstSundayNovember, 5, 30));
    const late = new Date(Date.UTC(year, 10, firstSundayNovember, 6, 30));
    const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric' });
    assert.equal(clock.format(early), clock.format(late)); // Two 1:30 a.m. readings, one hour apart.
    const ids = await Promise.all([offer(staff, early, 60), offer(staff, late)]);
    assert.equal((await request(ids[0]!)).status, 401);
    assert.equal((await request(ids[0]!, staff)).status, 403);
    const outcomes = await Promise.all(ids.map(id => request(id, customer)));
    assert.deepEqual(outcomes.map(response => response.status), [201, 201]);
    const views = await Promise.all(outcomes.map(response => response.json()));
    assert.deepEqual(views.map(view => view.slot.startsAt), [early.toISOString(), late.toISOString()]);
  });
});
