// The ticketing client against a recorded /admin/ticketing server (mocked
// fetch): the path, method, query and body of every route, and how an error
// answer becomes a TicketingRequestError.
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { createTicketingClient, readTicketingError, TicketingRequestError } from './client.ts';

type Call = { method: string; path: string; query: URLSearchParams; body: unknown; headers: Headers; credentials: RequestCredentials | undefined };
type Reply = { status?: number; body?: unknown; raw?: string; throws?: boolean };

let calls: Call[] = [];
let reply: Reply = { body: {} };

const fakeFetch: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  calls.push({
    method: init?.method ?? 'GET',
    path: url.pathname,
    query: url.searchParams,
    body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    headers: new Headers(init?.headers),
    credentials: init?.credentials,
  });
  if (reply.throws) throw new TypeError('Failed to fetch');
  return new Response(reply.raw ?? JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
};

const client = createTicketingClient({ baseUrl: 'https://medusa.test/', credentials: 'include', headers: () => ({ 'x-staff': 'yes' }), fetch: fakeFetch });

beforeEach(() => {
  calls = [];
  reply = { body: {} };
});

const last = (): Call => {
  const call = calls.at(-1);
  assert.ok(call, 'no request was sent');
  return call;
};

describe('ticketing client requests', () => {
  it('sends GETs with the session cookie, the extra headers and a query without empty values', async () => {
    await client.events({ status: 'on_sale', limit: 20, offset: 0 });
    const call = last();
    assert.equal(call.method, 'GET');
    assert.equal(call.path, '/admin/ticketing/events');
    assert.equal(call.query.get('status'), 'on_sale');
    assert.equal(call.query.get('limit'), '20');
    assert.equal(call.query.get('offset'), '0');
    assert.equal(call.credentials, 'include');
    assert.equal(call.headers.get('x-staff'), 'yes');
    assert.equal(call.headers.get('content-type'), null);

    await client.attendees('ses 1', { q: '', status: 'admitted', limit: 25 });
    assert.equal(last().path, '/admin/ticketing/sessions/ses%201/attendees');
    assert.equal(last().query.has('q'), false);
    assert.equal(last().query.get('status'), 'admitted');
  });

  const cases: { name: string; send: () => Promise<unknown>; method: string; path: string; body?: unknown; query?: Record<string, string> }[] = [
    { name: 'event', send: () => client.event('ev_1'), method: 'GET', path: '/admin/ticketing/events/ev_1' },
    {
      name: 'createEvent',
      send: () => client.createEvent({ venue_id: 'ven_1', title: 'Spring launch', kind: 'collection_launch', status: 'draft' }),
      method: 'POST',
      path: '/admin/ticketing/events',
      body: { venue_id: 'ven_1', title: 'Spring launch', kind: 'collection_launch', status: 'draft' },
    },
    {
      name: 'updateEvent',
      send: () => client.updateEvent('ev_1', { status: 'on_sale', add_ons: [{ variant_id: 'var_park', kind: 'parking' }] }),
      method: 'POST',
      path: '/admin/ticketing/events/ev_1',
      body: { status: 'on_sale', add_ons: [{ variant_id: 'var_park', kind: 'parking' }] },
    },
    {
      name: 'createSession',
      send: () => client.createSession('ev_1', { starts_at: '2026-12-20T18:00:00.000Z', ends_at: '2026-12-20T21:00:00.000Z', capacity: 120 }),
      method: 'POST',
      path: '/admin/ticketing/events/ev_1/sessions',
      body: { starts_at: '2026-12-20T18:00:00.000Z', ends_at: '2026-12-20T21:00:00.000Z', capacity: 120 },
    },
    { name: 'updateSession', send: () => client.updateSession('ses_1', { status: 'cancelled' }), method: 'POST', path: '/admin/ticketing/sessions/ses_1', body: { status: 'cancelled' } },
    {
      name: 'createTicketType',
      send: () => client.createTicketType('ses_1', { section_id: 'sec_1', name: 'VIP', kind: 'vip', price_minor: 12000, allotment: 20, upgrade_to: [] }),
      method: 'POST',
      path: '/admin/ticketing/sessions/ses_1/ticket-types',
      body: { section_id: 'sec_1', name: 'VIP', kind: 'vip', price_minor: 12000, allotment: 20, upgrade_to: [] },
    },
    {
      name: 'updateTicketType',
      send: () => client.updateTicketType('tt_1', { allotment: 30, upgrade_to: ['tt_2'] }),
      method: 'POST',
      path: '/admin/ticketing/ticket-types/tt_1',
      body: { allotment: 30, upgrade_to: ['tt_2'] },
    },
    { name: 'venues', send: () => client.venues(), method: 'GET', path: '/admin/ticketing/venues' },
    { name: 'venue', send: () => client.venue('ven_1'), method: 'GET', path: '/admin/ticketing/venues/ven_1' },
    {
      name: 'createVenue',
      send: () =>
        client.createVenue({
          name: 'Exhibition hall',
          time_zone: 'America/New_York',
          sections: [
            { name: 'Gallery floor', kind: 'general_admission', capacity: 120 },
            { name: 'Runway', kind: 'reserved', rows: ['A', 'B'], seats_per_row: 10 },
          ],
        }),
      method: 'POST',
      path: '/admin/ticketing/venues',
      body: {
        name: 'Exhibition hall',
        time_zone: 'America/New_York',
        sections: [
          { name: 'Gallery floor', kind: 'general_admission', capacity: 120 },
          { name: 'Runway', kind: 'reserved', rows: ['A', 'B'], seats_per_row: 10 },
        ],
      },
    },
    { name: 'updateVenue', send: () => client.updateVenue('ven_1', { address: null }), method: 'POST', path: '/admin/ticketing/venues/ven_1', body: { address: null } },
    { name: 'availability', send: () => client.availability('ses_1'), method: 'GET', path: '/admin/ticketing/sessions/ses_1/availability' },
    { name: 'seats', send: () => client.seats('ses_1'), method: 'GET', path: '/admin/ticketing/sessions/ses_1/seats' },
    {
      name: 'createHold',
      send: () =>
        client.createHold({ session_id: 'ses_1', tickets: [{ ticket_type_id: 'tt_1', quantity: 2, seat_ids: ['s1', 's2'] }], promoter_id: 'pro_1', email: 'a@b.test' }),
      method: 'POST',
      path: '/admin/ticketing/holds',
      body: { session_id: 'ses_1', tickets: [{ ticket_type_id: 'tt_1', quantity: 2, seat_ids: ['s1', 's2'] }], promoter_id: 'pro_1', email: 'a@b.test' },
    },
    { name: 'hold', send: () => client.hold('hold_1'), method: 'GET', path: '/admin/ticketing/holds/hold_1' },
    { name: 'releaseHold', send: () => client.releaseHold('hold_1'), method: 'DELETE', path: '/admin/ticketing/holds/hold_1' },
    {
      name: 'checkout',
      send: () => client.checkout('hold_1', { source_id: 'cnon:card-ok', idempotency_key: 'k1' }),
      method: 'POST',
      path: '/admin/ticketing/holds/hold_1/checkout',
      body: { source_id: 'cnon:card-ok', idempotency_key: 'k1' },
    },
    {
      name: 'upgrade',
      send: () => client.upgrade({ credential_id: 'cred_1', ticket_type_id: 'tt_vip' }),
      method: 'POST',
      path: '/admin/ticketing/upgrades',
      body: { credential_id: 'cred_1', ticket_type_id: 'tt_vip' },
    },
    {
      name: 'refund',
      send: () => client.refund({ credential_ids: ['cred_1'], reason: 'Cannot attend' }),
      method: 'POST',
      path: '/admin/ticketing/refunds',
      body: { credential_ids: ['cred_1'], reason: 'Cannot attend' },
    },
    {
      name: 'admit',
      send: () => client.admit({ payload: 'ATQ1.k1.claims.sig', session_id: 'ses_1' }),
      method: 'POST',
      path: '/admin/ticketing/admissions',
      body: { payload: 'ATQ1.k1.claims.sig', session_id: 'ses_1' },
    },
    {
      name: 'sales',
      send: () => client.sales({ channel: 'box_office', promoter_id: 'pro_1', limit: 25, offset: 50 }),
      method: 'GET',
      path: '/admin/ticketing/sales',
      query: { channel: 'box_office', promoter_id: 'pro_1', limit: '25', offset: '50' },
    },
    {
      name: 'reports',
      send: () => client.reports({ group_by: 'promoter', from: '2026-12-01', to: '2026-12-31' }),
      method: 'GET',
      path: '/admin/ticketing/reports',
      query: { group_by: 'promoter', from: '2026-12-01', to: '2026-12-31' },
    },
    { name: 'promoters', send: () => client.promoters(), method: 'GET', path: '/admin/ticketing/promoters' },
    { name: 'promoter', send: () => client.promoter('pro_1'), method: 'GET', path: '/admin/ticketing/promoters/pro_1' },
    {
      name: 'createPromoter',
      send: () => client.createPromoter({ name: 'Studio North', tracking_code: 'studio-north', commission_bps: 500 }),
      method: 'POST',
      path: '/admin/ticketing/promoters',
      body: { name: 'Studio North', tracking_code: 'studio-north', commission_bps: 500 },
    },
    {
      name: 'updatePromoter',
      send: () => client.updatePromoter('pro_1', { commission_bps: null }),
      method: 'POST',
      path: '/admin/ticketing/promoters/pro_1',
      body: { commission_bps: null },
    },
    { name: 'deletePromoter', send: () => client.deletePromoter('pro_1'), method: 'DELETE', path: '/admin/ticketing/promoters/pro_1' },
  ];

  for (const c of cases) {
    it(`${c.name}: ${c.method} ${c.path}`, async () => {
      await c.send();
      const call = last();
      assert.equal(call.method, c.method);
      assert.equal(call.path, c.path);
      assert.deepEqual(call.body, c.body);
      assert.equal(call.headers.get('content-type'), c.body === undefined ? null : 'application/json');
      for (const [key, value] of Object.entries(c.query ?? {})) assert.equal(call.query.get(key), value);
    });
  }

  it('returns the parsed answer body', async () => {
    reply = { body: { admitted: false, reason: 'already_admitted', message: 'Already admitted at 19:02.', admitted_at: '2026-12-20T19:02:00.000Z' } };
    const result = await client.admit({ payload: 'p' });
    assert.deepEqual(result, { admitted: false, reason: 'already_admitted', message: 'Already admitted at 19:02.', admitted_at: '2026-12-20T19:02:00.000Z' });
  });
});

describe('ticketing client errors', () => {
  const failure = async (send: () => Promise<unknown>): Promise<TicketingRequestError> => {
    try {
      await send();
    } catch (error) {
      assert.ok(error instanceof TicketingRequestError);
      return error;
    }
    assert.fail('the call did not fail');
  };

  it('reads the domain code from Medusa’s error body', async () => {
    reply = { status: 409, body: { type: 'not_allowed', code: 'seat_taken', message: 'Seat A3 is held.' } };
    const error = await failure(() => client.createHold({ session_id: 's', tickets: [] }));
    assert.equal(error.code, 'seat_taken');
    assert.equal(error.status, 409);
    assert.equal(error.type, 'not_allowed');
    assert.equal(error.message, 'Seat A3 is held.');
  });

  it('maps 403 business_not_assigned as its own code', async () => {
    reply = { status: 403, body: { type: 'forbidden', code: 'business_not_assigned', message: 'No business.' } };
    assert.equal((await failure(() => client.venues())).code, 'business_not_assigned');
  });

  it('tells a missing route (404 without a Medusa body) from a missing record (404 not_found)', async () => {
    reply = { status: 404, raw: '<!DOCTYPE html><pre>Cannot GET /admin/ticketing/events</pre>' };
    assert.equal((await failure(() => client.events())).code, 'route_missing');
    reply = { status: 404, body: { message: 'no route' } };
    assert.equal((await failure(() => client.events())).code, 'route_missing');
    reply = { status: 404, body: { type: 'not_found', message: 'Event ev_9 was not found.' } };
    const record = await failure(() => client.event('ev_9'));
    assert.equal(record.code, 'not_found');
    assert.equal(record.message, 'Event ev_9 was not found.');
  });

  it('falls back to Medusa’s type, then the status', async () => {
    reply = { status: 400, body: { type: 'invalid_data', message: 'capacity must be positive' } };
    assert.equal((await failure(() => client.createSession('e', { starts_at: '', ends_at: '', capacity: 0 }))).code, 'invalid_input');
    reply = { status: 402, body: { type: 'payment_authorization_error', message: 'declined' } };
    assert.equal((await failure(() => client.checkout('h', { source_id: 's', idempotency_key: 'k' }))).code, 'payment_declined');
    reply = { status: 401, raw: '' };
    assert.equal((await failure(() => client.venues())).code, 'unauthorized');
    reply = { status: 500, body: { type: 'unknown_error', message: 'boom' } };
    const server = await failure(() => client.venues());
    assert.equal(server.code, 'unknown');
    assert.equal(server.message, 'boom');
  });

  it('reports a request that never reached Medusa as network with status 0', async () => {
    reply = { throws: true };
    const error = await failure(() => client.venues());
    assert.equal(error.code, 'network');
    assert.equal(error.status, 0);
  });

  it('ignores an unknown code and keeps a generic message when the body has none', () => {
    const error = readTicketingError(409, { type: 'conflict', code: 'made_up' });
    assert.equal(error.code, 'unknown');
    assert.equal(error.message, 'Medusa answered 409.');
  });
});
