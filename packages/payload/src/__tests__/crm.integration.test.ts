// The CRM (PR #125) against a real Postgres, through the same request handler
// the web app mounts. Runs when ATELIER_TEST_DATABASE_URL names a local
// database ending in _test (its "payload" schema is dropped first); skips
// otherwise.
//
// Medusa is a stand-in on `globalThis.fetch` that answers the two Admin API
// reads the CRM makes, keyed by the `customer_id` it is asked for, the way
// Medusa 2.23 does. apps/medusa/integration-tests/http/crm.spec.ts runs the
// same queries against a real Medusa with a real order and return.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Payload } from 'payload';
import { applyTestEnv, TEST_ENV } from './load-config.ts';

const databaseUrl = process.env.ATELIER_TEST_DATABASE_URL;
const ORIGIN = TEST_ENV.BETTER_AUTH_URL;
const MEDUSA = 'https://medusa.test';
// Split so no key-shaped literal sits in the source (push protection). Never valid anywhere.
const FAKE_ADMIN_KEY = 'sk_' + 'atelier_fake_medusa_admin_key';

function assertThrowaway(url: string): void {
  const parsed = new URL(url);
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(parsed.hostname);
  if (!local || !/_test$/.test(parsed.pathname)) {
    throw new Error(`ATELIER_TEST_DATABASE_URL must name a local database ending in _test; got host ${parsed.hostname}, database ${parsed.pathname}.`);
  }
}

type Jar = Map<string, string>;
type Json = Record<string, any>;

describe('CRM customer records on Postgres', { skip: databaseUrl === undefined ? 'ATELIER_TEST_DATABASE_URL is not set' : false }, () => {
  let payload: Payload;
  let handlePayloadRequest: typeof import('../handler.ts').handlePayloadRequest;
  const realFetch = globalThis.fetch;
  /** Orders the stand-in Medusa holds, by Medusa customer id. */
  const ordersByCustomer = new Map<string, Json[]>();
  const returnsByOrder = new Map<string, Json[]>();
  /** Every Admin API request the CRM made. */
  const seen: { path: string; params: URLSearchParams; authorization: string | null }[] = [];
  let medusaDown = false;

  async function call(path: string, init: { method?: string; body?: unknown; jar?: Jar } = {}): Promise<Response> {
    const headers = new Headers({ origin: ORIGIN });
    if (init.body !== undefined) headers.set('content-type', 'application/json');
    if (init.jar !== undefined && init.jar.size > 0) headers.set('cookie', [...init.jar].map(([k, v]) => `${k}=${v}`).join('; '));
    const response = await handlePayloadRequest(
      new Request(`${ORIGIN}${path}`, {
        method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
        headers,
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      }),
    );
    if (init.jar !== undefined) {
      for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(';');
        const at = pair!.indexOf('=');
        init.jar.set(pair!.slice(0, at), pair!.slice(at + 1));
      }
    }
    return response;
  }

  /** A signed-in account with `role`, named `name`. */
  async function account(email: string, role = 'customer', name = 'Test Customer'): Promise<{ jar: Jar; id: number }> {
    const jar: Jar = new Map();
    const signUp = await call('/payload-api/auth/sign-up/email', { body: { email, password: 'correct horse battery', name }, jar });
    assert.equal(signUp.status, 200, await signUp.clone().text());
    const me = (await (await call('/payload-api/users/me', { jar })).json()) as { user: { id: number } };
    if (role !== 'customer') await payload.update({ collection: 'users', id: me.user.id, data: { role: role as never }, overrideAccess: true });
    return { jar, id: me.user.id };
  }

  const getJson = async (path: string, jar?: Jar) => {
    const response = await call(path, { jar });
    return { status: response.status, body: (await response.json().catch(() => null)) as Json };
  };

  before(async () => {
    assertThrowaway(databaseUrl!);
    process.env.DATABASE_URL = databaseUrl!;
    applyTestEnv();
    process.env.MEDUSA_BACKEND_URL = MEDUSA;
    process.env.MEDUSA_ADMIN_API_KEY = FAKE_ADMIN_KEY;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
      if (url.origin !== MEDUSA) return realFetch(input, init);
      seen.push({ path: url.pathname, params: url.searchParams, authorization: new Headers(init?.headers).get('authorization') });
      if (medusaDown) return Response.json({ message: 'down' }, { status: 503 });
      if (url.pathname === '/admin/orders') {
        const customerId = url.searchParams.get('customer_id') ?? '';
        const orders = ordersByCustomer.get(customerId) ?? [];
        return Response.json({ orders, count: orders.length, offset: 0, limit: 20 });
      }
      if (url.pathname === '/admin/returns') {
        const ids = url.searchParams.getAll('order_id[]');
        return Response.json({ returns: ids.flatMap((id) => returnsByOrder.get(id) ?? []) });
      }
      return Response.json({ message: 'not found' }, { status: 404 });
    }) as typeof fetch;

    const payloadModule = await import('payload');
    ({ handlePayloadRequest } = await import('../handler.ts'));
    const { default: built } = await import('../payload.config.ts');
    payload = await payloadModule.getPayload({ config: await built });
    const { sql } = await import('@payloadcms/db-postgres');
    // The CRM fixture runs every migration, including the concierge schema.
    await payload.db.drizzle.execute(sql`DROP SCHEMA IF EXISTS "atelier_concierge" CASCADE`);
    await payload.db.drizzle.execute(sql`DROP SCHEMA IF EXISTS "payload" CASCADE`);
    const { migrations } = await import('../migrations/index.ts');
    await payload.db.migrate({ migrations: migrations as never });
  });

  after(async () => {
    globalThis.fetch = realFetch;
    delete process.env.MEDUSA_BACKEND_URL;
    delete process.env.MEDUSA_ADMIN_API_KEY;
    await payload?.destroy();
  });

  let admin: { jar: Jar; id: number };
  let ops: { jar: Jar; id: number };
  let rep: { jar: Jar; id: number };
  let otherRep: { jar: Jar; id: number };
  let merchandiser: { jar: Jar; id: number };
  let ada: { jar: Jar; id: number };
  let bo: { jar: Jar; id: number };
  let cy: { jar: Jar; id: number };
  const ADA_MEDUSA = 'cus_01CRMADA000000000000000000';
  const BO_MEDUSA = 'cus_01CRMBO0000000000000000000';

  async function history(customer: number, staff: number) {
    const startsAt = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const endsAt = new Date(Date.parse(startsAt) + 30 * 60_000).toISOString();
    const conversation = await payload.create({ collection: 'conversations', data: { subject: `Sofa for ${customer}`, topic: 'sales', customer, staff, status: 'open', lastMessageAt: new Date().toISOString() }, overrideAccess: true });
    await payload.create({ collection: 'messages', data: { conversation: conversation.id, author: customer, kind: 'text', body: 'Hello' } as never, overrideAccess: true });
    const quote = await payload.create({
      collection: 'quotes',
      data: { title: `Living room ${customer}`, customer, staff, conversation: conversation.id, status: 'sent', medusaDraftOrderId: `order_draft_crm_${customer}`, currencyCode: 'usd', total: 1250, expiresAt: endsAt },
      overrideAccess: true,
    });
    const slot = await payload.create({ collection: 'consultation-slots', data: { staff, startsAt, endsAt } as never, overrideAccess: true, req: { user: { id: staff, role: 'admin', collection: 'users' } } as never });
    await payload.update({ collection: 'consultation-slots', id: slot.id, data: { status: 'booked', customer, conversation: conversation.id, customerNote: 'Bring swatches' } as never, overrideAccess: true });
    return { conversation, quote, slot };
  }

  it('sets up staff and customers', async () => {
    admin = await account('crm-admin@example.com', 'admin', 'Admin');
    ops = await account('crm-ops@example.com', 'ops', 'Ops');
    rep = await account('crm-rep@example.com', 'sales-rep', 'Riley Rep');
    otherRep = await account('crm-rep2@example.com', 'sales-rep', 'Other Rep');
    merchandiser = await account('crm-merch@example.com', 'merchandiser', 'Merch');
    ada = await account('ada@example.com', 'customer', 'Ada Lovelace');
    bo = await account('bo@example.com', 'customer', 'Bo Diddley');
    cy = await account('cy@example.com', 'customer', '=HYPERLINK("http://evil.example")');
    // The link Medusa confirms at sign-in (commerce/link.ts); written directly here.
    await payload.update({ collection: 'users', id: ada.id, data: { medusaCustomerId: ADA_MEDUSA }, overrideAccess: true });
    await payload.update({ collection: 'users', id: bo.id, data: { medusaCustomerId: BO_MEDUSA }, overrideAccess: true });
  });

  it('lets admins and ops assign an advisor, refuses advisors, and audits the change', async () => {
    const assign = (jar: Jar, customer: number, advisor: number | null) => call(`/payload-api/users/${customer}/crm`, { jar, method: 'PATCH', body: { advisor } });
    assert.equal((await assign(rep.jar, ada.id, rep.id)).status, 404, 'an unassigned customer does not exist for an advisor');
    assert.equal((await assign(admin.jar, ada.id, merchandiser.id)).status, 400, 'only sales reps and designers are advisors');
    const assigned = await assign(admin.jar, ada.id, rep.id);
    assert.equal(assigned.status, 200, await assigned.clone().text());
    assert.deepEqual(((await assigned.json()) as Json).customer.advisor, { id: String(rep.id), name: 'Riley Rep' });
    assert.equal((await assign(ops.jar, bo.id, otherRep.id)).status, 200);
    // Now in the rep's scope, but reassigning is still a manager's job.
    assert.equal((await assign(rep.jar, ada.id, otherRep.id)).status, 403);
    // REST cannot set it, not even for an admin: the endpoint owns the audit.
    await call(`/payload-api/users/${cy.id}`, { jar: admin.jar, method: 'PATCH', body: { advisor: rep.id } });
    assert.equal((await payload.findByID({ collection: 'users', id: cy.id, overrideAccess: true })).advisor ?? null, null);
    const audits = await payload.find({ collection: 'audit-logs', where: { and: [{ action: { equals: 'crm.customer.updated' } }, { subjectId: { equals: String(ada.id) } }] }, overrideAccess: true });
    assert.equal(audits.totalDocs, 1);
    assert.deepEqual(audits.docs[0]!.after, { advisor: String(rep.id) });
    assert.equal(audits.docs[0]!.actor && typeof audits.docs[0]!.actor === 'object' ? audits.docs[0]!.actor.id : audits.docs[0]!.actor, admin.id);
  });

  it('lists only the customers in the caller’s scope, and no one else’s', async () => {
    const all = await getJson('/payload-api/users/crm?limit=50', admin.jar);
    assert.equal(all.status, 200);
    const allIds = all.body.customers.map((c: Json) => c.id).sort();
    assert.deepEqual(allIds, [ada.id, bo.id, cy.id].map(String).sort(), 'staff accounts are never CRM records');
    assert.equal(all.body.permissions.canExport, true);

    const mine = await getJson('/payload-api/users/crm', rep.jar);
    assert.equal(mine.status, 200);
    assert.deepEqual(mine.body.customers.map((c: Json) => c.id), [String(ada.id)]);
    assert.equal(mine.body.permissions.canExport, false);
    // Filters narrow within the scope; they never widen it.
    assert.deepEqual((await getJson(`/payload-api/users/crm?advisor=${otherRep.id}`, rep.jar)).body.customers, []);

    assert.equal((await getJson('/payload-api/users/crm', merchandiser.jar)).status, 403);
    assert.equal((await getJson('/payload-api/users/crm', ada.jar)).status, 403);
    assert.equal((await getJson('/payload-api/users/crm')).status, 401);
    const cache = (await call('/payload-api/users/crm', { jar: admin.jar })).headers.get('cache-control') ?? '';
    assert.match(cache, /\bno-store\b/);
  });

  it('shows a linked customer’s Medusa orders and returns in their profile and nowhere else', async () => {
    ordersByCustomer.set(ADA_MEDUSA, [
      { id: 'order_01ADA1', display_id: 1001, status: 'completed', payment_status: 'captured', fulfillment_status: 'delivered', created_at: '2026-11-20T10:00:00.000Z', currency_code: 'usd', total: 1250, customer_id: ADA_MEDUSA },
      // A row for someone else, as a wrong filter would return it: never shown.
      { id: 'order_01INTRUDER', display_id: 1002, status: 'pending', created_at: '2026-11-21T10:00:00.000Z', currency_code: 'usd', total: 99, customer_id: BO_MEDUSA },
    ]);
    ordersByCustomer.set(BO_MEDUSA, [{ id: 'order_01BO1', display_id: 1003, status: 'pending', created_at: '2026-11-22T10:00:00.000Z', currency_code: 'usd', total: 400, customer_id: BO_MEDUSA }]);
    returnsByOrder.set('order_01ADA1', [{ id: 'return_01ADA', order_id: 'order_01ADA1', display_id: 1, status: 'received', created_at: '2026-11-25T10:00:00.000Z', received_at: '2026-11-26T10:00:00.000Z', refund_amount: 1250 }]);
    returnsByOrder.set('order_01INTRUDER', [{ id: 'return_01INTRUDER', order_id: 'order_01INTRUDER', status: 'requested', created_at: '2026-11-25T10:00:00.000Z' }]);
    await history(ada.id, rep.id);
    await history(bo.id, otherRep.id);
    seen.length = 0;

    const profile = await getJson(`/payload-api/users/${ada.id}/crm`, rep.jar);
    assert.equal(profile.status, 200, JSON.stringify(profile.body));
    assert.equal(profile.body.customer.name, 'Ada Lovelace');
    assert.equal(profile.body.customer.medusaCustomerId, ADA_MEDUSA);
    assert.equal(profile.body.commerce.state, 'ok');
    assert.deepEqual(profile.body.commerce.orders.map((o: Json) => o.id), ['order_01ADA1']);
    assert.equal(profile.body.commerce.orders[0].total, 1250);
    assert.deepEqual(profile.body.commerce.returns.map((r: Json) => r.id), ['return_01ADA']);
    // The Admin API was asked for this customer's orders only, with the server's key.
    const orderCalls = seen.filter((s) => s.path === '/admin/orders');
    assert.equal(orderCalls.length, 1);
    assert.equal(orderCalls[0]!.params.get('customer_id'), ADA_MEDUSA);
    assert.equal(orderCalls[0]!.authorization, `Basic ${FAKE_ADMIN_KEY}`);
    assert.deepEqual(seen.find((s) => s.path === '/admin/returns')!.params.getAll('order_id[]'), ['order_01ADA1']);

    // Quotes, the booking, the conversation and activity come from Payload's own rows.
    assert.equal(profile.body.quotes.items.length, 1);
    assert.equal(profile.body.quotes.items[0].title, `Living room ${ada.id}`);
    assert.equal(profile.body.appointments.items[0].status, 'booked');
    assert.equal(profile.body.appointments.items[0].customerNote, undefined, 'the booking note stays with the participants');
    assert.equal(profile.body.conversations.items.length, 1);
    const kinds = new Set(profile.body.activity.map((a: Json) => a.kind));
    for (const kind of ['order', 'return', 'quote', 'appointment', 'conversation']) assert.ok(kinds.has(kind), `activity has no ${kind}`);
    assert.ok(!JSON.stringify(profile.body).includes('INTRUDER'));
    assert.ok(!JSON.stringify(profile.body).includes('Bring swatches'));

    // Bo belongs to another advisor: not found for this one, visible to ops.
    assert.equal((await getJson(`/payload-api/users/${bo.id}/crm`, rep.jar)).status, 404);
    const boProfile = await getJson(`/payload-api/users/${bo.id}/crm`, ops.jar);
    assert.deepEqual(boProfile.body.commerce.orders.map((o: Json) => o.id), ['order_01BO1']);
    // Managers get the advisors they can assign (sales reps and designers only); advisors get none.
    assert.ok(boProfile.body.advisors.some((a: Json) => a.id === String(rep.id)));
    assert.ok(boProfile.body.advisors.every((a: Json) => a.id !== String(merchandiser.id) && a.id !== String(ops.id)));
    assert.deepEqual(profile.body.advisors, []);
    // A staff account is not a customer record, and customers have no CRM view.
    assert.equal((await getJson(`/payload-api/users/${rep.id}/crm`, admin.jar)).status, 404);
    assert.equal((await getJson(`/payload-api/users/${ada.id}/crm`, ada.jar)).status, 403);
  });

  it('keeps the profile up when Medusa is down, and says when a customer is not linked', async () => {
    medusaDown = true;
    try {
      const profile = await getJson(`/payload-api/users/${ada.id}/crm`, admin.jar);
      assert.equal(profile.status, 200);
      assert.equal(profile.body.commerce.state, 'unavailable');
      assert.equal(profile.body.quotes.items.length, 1);
    } finally {
      medusaDown = false;
    }
    assert.equal((await getJson(`/payload-api/users/${cy.id}/crm`, admin.jar)).body.commerce.state, 'not_linked');
  });

  it('adds append-only notes that only staff in scope read', async () => {
    const added = await call(`/payload-api/users/${ada.id}/crm/notes`, { jar: rep.jar, body: { kind: 'call', body: 'Wants the walnut finish.' } });
    assert.equal(added.status, 201, await added.clone().text());
    assert.equal((await call(`/payload-api/users/${bo.id}/crm/notes`, { jar: rep.jar, body: { body: 'Not mine' } })).status, 404);
    assert.equal((await call(`/payload-api/users/${ada.id}/crm/notes`, { jar: rep.jar, body: { kind: 'fax', body: 'x' } })).status, 400);
    assert.equal((await call(`/payload-api/users/${ada.id}/crm/notes`, { jar: rep.jar, body: { body: 'x'.repeat(2001) } })).status, 400);
    assert.equal((await call(`/payload-api/users/${ada.id}/crm/notes`, { jar: ada.jar, body: { body: 'self note' } })).status, 403);
    await call(`/payload-api/users/${bo.id}/crm/notes`, { jar: otherRep.jar, body: { body: 'Bo prefers mornings.' } });

    const profile = await getJson(`/payload-api/users/${ada.id}/crm`, rep.jar);
    assert.deepEqual(profile.body.notes.items.map((n: Json) => [n.kind, n.body, n.author.name]), [['call', 'Wants the walnut finish.', 'Riley Rep']]);
    assert.ok(profile.body.activity.some((a: Json) => a.kind === 'note'));

    // The collection's own REST read applies the same scope.
    const repNotes = await getJson('/payload-api/customer-notes?depth=0', rep.jar);
    assert.deepEqual(repNotes.body.docs.map((n: Json) => n.body), ['Wants the walnut finish.']);
    assert.equal((await getJson('/payload-api/customer-notes', ops.jar)).body.docs.length, 2);
    assert.equal((await getJson('/payload-api/customer-notes', ada.jar)).body.docs?.length ?? 0, 0);
    // No REST writes: notes come only from the endpoint.
    assert.equal((await call('/payload-api/customer-notes', { jar: admin.jar, body: { customer: ada.id, body: 'x', kind: 'note' } })).status, 403);
    const note = repNotes.body.docs[0];
    assert.equal((await call(`/payload-api/customer-notes/${note.id}`, { jar: rep.jar, method: 'PATCH', body: { body: 'edited' } })).status, 403);
  });

  it('lets advisors segment their customers and filters by segment, consent, link and search', async () => {
    assert.equal((await call(`/payload-api/users/${ada.id}/crm`, { jar: rep.jar, method: 'PATCH', body: { segments: ['vip', 'design-client'] } })).status, 200);
    assert.equal((await call(`/payload-api/users/${ada.id}/crm`, { jar: rep.jar, method: 'PATCH', body: { segments: ['whale'] } })).status, 400);
    assert.equal((await call(`/payload-api/users/${ada.id}/crm`, { jar: rep.jar, method: 'PATCH', body: { location: { city: 'Harlem' } } })).status, 403);
    assert.equal((await call(`/payload-api/users/${ada.id}/crm`, { jar: admin.jar, method: 'PATCH', body: { location: { city: 'New York', region: 'NY', country: 'us' } } })).status, 200);
    assert.equal((await call(`/payload-api/users/${cy.id}/crm`, { jar: admin.jar, method: 'PATCH', body: { segments: ['trade'] } })).status, 200);
    // Ada opts in to email herself.
    const optIn = await call(`/payload-api/users/${ada.id}`, { jar: ada.jar, method: "PATCH", body: { communication: { email: true } } });
    assert.equal(optIn.status, 200, await optIn.clone().text());

    const ids = async (query: string, jar = admin.jar) => (await getJson(`/payload-api/users/crm?${query}`, jar)).body.customers.map((c: Json) => c.id);
    assert.deepEqual(await ids('segment=vip'), [String(ada.id)]);
    assert.deepEqual(await ids('segment=trade'), [String(cy.id)]);
    assert.deepEqual(await ids('consent=email'), [String(ada.id)]);
    assert.deepEqual(await ids('consent=sms'), []);
    assert.deepEqual((await ids('linked=false')), [String(cy.id)]);
    assert.deepEqual((await ids('linked=true&sort=name')), [String(ada.id), String(bo.id)]);
    assert.deepEqual(await ids('q=lovelace'), [String(ada.id)]);
    assert.deepEqual(await ids('q=bo%40example'), [String(bo.id)]);
    assert.deepEqual(await ids('advisor=none'), [String(cy.id)]);
    assert.deepEqual(await ids('advisor=me', rep.jar), [String(ada.id)]);
    assert.equal((await getJson('/payload-api/users/crm?segment=whale', admin.jar)).status, 400);
    assert.equal((await getJson('/payload-api/users/crm?consent=fax', admin.jar)).status, 400);

    const row = (await getJson('/payload-api/users/crm?segment=vip', admin.jar)).body.customers[0];
    assert.deepEqual(row.segments, ['vip', 'design-client']);
    assert.deepEqual(row.location, { city: 'New York', region: 'NY', country: 'US' });
    assert.deepEqual(row.consent, { email: true, sms: false, push: false });
  });

  it('keeps consent the customer’s own choice, stamps it and audits it', async () => {
    const before = await payload.findByID({ collection: 'users', id: ada.id, overrideAccess: true });
    assert.equal(before.communication?.email, true);
    assert.ok(before.communication?.consentUpdatedAt, 'the opt-in is stamped');
    const audits = await payload.find({ collection: 'audit-logs', where: { and: [{ action: { equals: 'crm.consent.changed' } }, { subjectId: { equals: String(ada.id) } }] }, overrideAccess: true });
    assert.equal(audits.totalDocs, 1);
    assert.deepEqual(audits.docs[0]!.before, { email: false, sms: false, push: false });
    assert.deepEqual(audits.docs[0]!.after, { email: true, sms: false, push: false });

    // Staff cannot opt a customer in, admins included, and a customer cannot write the stamp.
    await call(`/payload-api/users/${bo.id}`, { jar: admin.jar, method: 'PATCH', body: { communication: { sms: true } } });
    await call(`/payload-api/users/${bo.id}`, { jar: rep.jar, method: 'PATCH', body: { communication: { sms: true } } });
    await call(`/payload-api/users/${bo.id}`, { jar: bo.jar, method: 'PATCH', body: { communication: { consentUpdatedAt: '2000-01-01T00:00:00.000Z' } } });
    const bob = await payload.findByID({ collection: 'users', id: bo.id, overrideAccess: true });
    assert.equal(bob.communication?.sms ?? false, false);
    assert.equal(bob.communication?.consentUpdatedAt ?? null, null);

    // The customer reads their own choices and advisor; never their segments.
    const self = (await getJson(`/payload-api/users/${ada.id}`, ada.jar)).body;
    assert.equal(self.communication.email, true);
    assert.equal(self.segments, undefined);
    // A sales rep reads every user over REST (Users.ts), but CRM fields only for their own customers.
    const other = (await getJson(`/payload-api/users/${bo.id}`, rep.jar)).body;
    assert.equal(other.communication, undefined);
    assert.equal(other.segments, undefined);
    assert.equal(other.location, undefined);
    const own = (await getJson(`/payload-api/users/${ada.id}`, rep.jar)).body;
    assert.deepEqual(own.segments, ['vip', 'design-client']);
  });

  it('exports CSV for admins and ops only, neutralises formulas and audits every export', async () => {
    assert.equal((await call('/payload-api/users/crm/export', { jar: rep.jar })).status, 403);
    assert.equal((await call('/payload-api/users/crm/export', { jar: merchandiser.jar })).status, 403);
    assert.equal((await call('/payload-api/users/crm/export', { jar: ada.jar })).status, 403);
    assert.equal((await call('/payload-api/users/crm/export')).status, 401);
    const response = await call('/payload-api/users/crm/export', { jar: ops.jar });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /^text\/csv/);
    assert.match(response.headers.get('content-disposition') ?? '', /^attachment; filename="customers-\d{4}-\d{2}-\d{2}\.csv"$/);
    assert.match(response.headers.get('cache-control') ?? '', /\bno-store\b/);
    const lines = (await response.text()).trim().split('\r\n');
    assert.equal(lines[0], 'id,name,email,segments,advisor,consent_email,consent_sms,consent_push,city,region,country,commerce_linked,created_at');
    assert.equal(lines.length, 4, 'three customers, no staff');
    assert.ok(lines.some((line) => line.startsWith(`"${cy.id}","'=HYPERLINK`)), 'a formula-looking name is neutralised');
    assert.ok(!lines.some((line) => line.includes('crm-rep@example.com')));

    const filtered = (await (await call('/payload-api/users/crm/export?consent=email', { jar: admin.jar })).text()).trim().split('\r\n');
    assert.equal(filtered.length, 2);
    const audits = await payload.find({ collection: 'audit-logs', where: { action: { equals: 'crm.customers.exported' } }, sort: 'createdAt', overrideAccess: true });
    assert.equal(audits.totalDocs, 2);
    assert.deepEqual(audits.docs[1]!.after, { rows: 1, consent: 'email' });
  });

  it('erases the CRM record with the account and keeps an audit of what went', async () => {
    const before = await payload.find({ collection: 'customer-notes', where: { customer: { equals: ada.id } }, overrideAccess: true });
    assert.equal(before.totalDocs, 1);
    const slotBefore = await payload.find({ collection: 'consultation-slots', where: { customer: { equals: ada.id } }, overrideAccess: true });
    assert.equal(slotBefore.totalDocs, 1);
    const slotId = slotBefore.docs[0]!.id;

    const removed = await call(`/payload-api/users/${ada.id}`, { jar: admin.jar, method: 'DELETE' });
    assert.equal(removed.status, 200, await removed.clone().text());

    for (const [collection, field] of [['customer-notes', 'customer'], ['quotes', 'customer'], ['conversations', 'customer']] as const) {
      assert.equal((await payload.count({ collection, where: { [field]: { equals: ada.id } }, overrideAccess: true })).totalDocs, 0, collection);
    }
    const slot = await payload.findByID({ collection: 'consultation-slots', id: slotId, overrideAccess: true });
    assert.equal(slot.status, 'cancelled');
    assert.equal(slot.customer ?? null, null);
    assert.equal(slot.customerNote ?? null, null);
    const erased = await payload.find({ collection: 'audit-logs', where: { and: [{ action: { equals: 'crm.customer.erased' } }, { subjectId: { equals: String(ada.id) } }] }, overrideAccess: true });
    assert.deepEqual(erased.docs[0]!.after, { notes: 1, conversations: 1, quotes: 1, appointments: 1 });
    // Earlier audit rows about the customer are kept.
    assert.ok((await payload.count({ collection: 'audit-logs', where: { subjectId: { equals: String(ada.id) } }, overrideAccess: true })).totalDocs >= 3);
    // Bo's record is untouched.
    assert.equal((await payload.count({ collection: 'customer-notes', where: { customer: { equals: bo.id } }, overrideAccess: true })).totalDocs, 1);
    assert.equal((await getJson(`/payload-api/users/${ada.id}/crm`, admin.jar)).status, 404);
  });

  it('keeps the customer-facing summary to the customer and admins', async () => {
    assert.equal((await getJson(`/payload-api/users/${bo.id}/crm-summary`, bo.jar)).status, 200);
    assert.equal((await getJson(`/payload-api/users/${bo.id}/crm-summary`, otherRep.jar)).status, 404);
  });
});
