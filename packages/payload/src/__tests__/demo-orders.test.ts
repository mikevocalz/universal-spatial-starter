import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { staffOrders } from '../admin/staff-orders.ts';
import { demoOrder, dispatch, newDemoCart, receiptKey } from '../demo/orders.ts';

test(
  'demo checkout verifies consent, places one order and sends each simulated stage once',
  {
    skip: !process.env.ATELIER_TEST_DATABASE_URL,
  },
  async () => {
    const database = process.env.ATELIER_TEST_DATABASE_URL!;
    const url = new URL(database);
    assert.ok(
      ['localhost', '127.0.0.1', '::1'].includes(url.hostname) && url.pathname.endsWith('_test'),
      'Use a disposable local database ending in _test',
    );
    process.env.DATABASE_URL = database;
    process.env.PAYLOAD_SECRET = 'demo-order-test-only-secret';
    process.env.ATELIER_DEMO_STORE = 'true';
    process.env.TWILIO_ACCOUNT_SID = 'fixture';
    process.env.TWILIO_API_KEY = 'fixture-key';
    process.env.TWILIO_API_SECRET = 'fixture-secret';
    process.env.TWILIO_FROM_NUMBER = '+12025550110';
    const client = new pg.Client({ connectionString: database });
    await client.connect();
    const received: string[] = [];
    let network: 'ok' | 'reject' | 'ambiguous' = 'ok';
    const fetchBefore = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      assert.equal(String(url), 'https://api.twilio.com/2010-04-01/Accounts/fixture/Messages.json');
      assert.equal(new Headers(init?.headers).get('authorization'), 'Basic ' + Buffer.from('fixture-key:fixture-secret').toString('base64'));
      received.push(new URLSearchParams(String(init?.body)).get('Body')!);
      if (network === 'reject') return Response.json({}, { status: 400 });
      if (network === 'ambiguous') throw new Error('Twilio response timed out');
      return Response.json({ sid: 'fixture-' + received.length }, { status: 201 });
    };
    const request = (intent: string, body: object) =>
      new Request('https://demo.example', {
        method: 'POST',
        headers: { 'x-atelier-demo': intent, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    const cart = () => newDemoCart(request('cart', {})).json() as Promise<{ id: string }>;
    const { id } = await cart();
    const key = receiptKey(id)!;
    const phone = '+12025550121';
    try {
      await client.query('CREATE SCHEMA IF NOT EXISTS payload');
      await client.query('CREATE TABLE IF NOT EXISTS payload.users(id integer PRIMARY KEY)');
      await client.query(await readFile(new URL('../demo/schema.sql', import.meta.url), 'utf8'));
      const lines = [{ handle: 'form-lounge-chair', variant: 'test-chair', quantity: 2 }];
      assert.equal((await demoOrder(request('send-code', { phone, consent: false }), id)).status, 400);
      assert.equal((await demoOrder(request('send-code', { phone, consent: true }), id)).status, 200);
      assert.equal((await demoOrder(request('send-code', { phone, consent: true }), id)).status, 429);
      const code = received[0]?.match(/\b\d{6}\b/)?.[0];
      assert.ok(code);
      assert.equal((await demoOrder(request('verify-code', { code: '000000' }), id)).status, 400);
      assert.equal((await demoOrder(request('verify-code', { code }), id)).status, 200);
      const order = await demoOrder(request('order', { lines }), id);
      assert.equal(order.status, 200);
      const receipt = await order.json();
      const staff = await (await staffOrders(new URLSearchParams())).json();
      assert.equal(staff.source, 'all');
      assert.equal(staff.orders[0].payment, 'paid');
      assert.equal(staff.orders[0].origin, 'demo');
      assert.deepEqual(await (await demoOrder(request('order', { lines }), id)).json(), receipt);
      assert.equal(received.length, 2);
      assert.match(received[1]!, /Processed/);
      await client.query("UPDATE payload.demo_orders SET placed_at=now()-interval '11 minutes' WHERE receipt=$1", [key]);
      await client.query('UPDATE payload.demo_sms_events SET due_at=now() WHERE receipt=$1', [key]);
      await Promise.all([dispatch(), dispatch()]);
      assert.equal(received.length, 4);
      assert.match(received[2]!, /On its way/);
      assert.match(received[3]!, /Delivered/);
      const tracking = await (await demoOrder(new Request('https://demo.example'), id)).json();
      assert.ok(tracking.stages.every((v: { done: boolean }) => v.done));
      assert.equal(await dispatch(), 0);
      const other = await cart();
      const otherKey = receiptKey(other.id)!;
      try {
        const send = () => demoOrder(request('send-code', { phone: '+12025550123', consent: true }), other.id);
        assert.equal((await demoOrder(request('send-code', { phone: '+12025550122', consent: true }), other.id)).status, 200);
        assert.equal((await demoOrder(request('stop-texts', {}), other.id)).status, 200);
        for (let i = 0; i < 3; i++) {
          assert.equal((await send()).status, 200);
          await client.query("UPDATE payload.demo_sms_requests SET requested_at=now()-interval '11 minutes' WHERE receipt=$1", [otherKey]);
          await client.query("UPDATE payload.demo_sms_consent SET requested_at=now()-interval '11 minutes' WHERE receipt=$1", [otherKey]);
        }
        assert.equal((await send()).status, 429);
      } finally {
        await client.query('DELETE FROM payload.demo_sms_requests WHERE receipt=$1', [otherKey]);
        await client.query('DELETE FROM payload.demo_sms_consent WHERE receipt=$1', [otherKey]);
      }
      const attempt = await cart();
      const attemptKey = receiptKey(attempt.id)!;
      const sendVerification = (phone: string) => demoOrder(request('send-code', { phone, consent: true }), attempt.id);
      const readAttempt = () => demoOrder(new Request('https://demo.example'), attempt.id).then(r => r.json());
      try {
        delete process.env.TWILIO_FROM_NUMBER;
        assert.equal((await readAttempt()).smsAvailable, false);
        assert.equal((await sendVerification('+12025550124')).status, 503);
        process.env.TWILIO_FROM_NUMBER = '+12025550110';

        network = 'reject';
        assert.equal((await sendVerification('+12025550124')).status, 503);
        assert.equal((await readAttempt()).pending, false);
        assert.equal((await sendVerification('+12025550124')).status, 429, 'provider rejection cannot bypass rate limits');
        const rejectedCode = received.at(-1)?.match(/\b\d{6}\b/)?.[0];
        assert.ok(rejectedCode);
        assert.equal((await demoOrder(request('verify-code', { code: rejectedCode }), attempt.id)).status, 400);

        network = 'ambiguous';
        const uncertain = await sendVerification('+12025550125');
        assert.equal(uncertain.status, 202);
        assert.deepEqual(await uncertain.json(), { sent: false, pending: true });
        assert.equal((await readAttempt()).pending, true);
        assert.equal((await sendVerification('+12025550125')).status, 429, 'ambiguous send cannot immediately duplicate a text');
        const possibleCode = received.at(-1)?.match(/\b\d{6}\b/)?.[0];
        assert.ok(possibleCode);
        assert.equal((await demoOrder(request('verify-code', { code: possibleCode }), attempt.id)).status, 200);
      } finally {
        network = 'ok';
        await client.query('DELETE FROM payload.demo_sms_requests WHERE receipt=$1', [attemptKey]);
        await client.query('DELETE FROM payload.demo_sms_consent WHERE receipt=$1', [attemptKey]);
      }
      process.env.ATELIER_DEMO_STORE = 'false';
      assert.equal((await demoOrder(request('order', { lines }), id)).status, 404);
    } finally {
      globalThis.fetch = fetchBefore;
      await client.query('DELETE FROM payload.demo_sms_requests WHERE receipt=$1', [key]);
      await client.query('DELETE FROM payload.demo_sms_events WHERE receipt=$1', [key]);
      await client.query('DELETE FROM payload.demo_orders WHERE receipt=$1', [key]);
      await client.query('DELETE FROM payload.demo_sms_consent WHERE receipt=$1', [key]);
      await client.end();
    }
  },
);


test('staff Orders keeps paging steady when new orders arrive and shows demo orders when Medusa is offline', {
  skip: !process.env.ATELIER_TEST_DATABASE_URL,
}, async () => {
  const database = process.env.ATELIER_TEST_DATABASE_URL!;
  const url = new URL(database);
  assert.ok(['localhost', '127.0.0.1', '::1'].includes(url.hostname) && url.pathname.endsWith('_test'));
  const save = { url: process.env.MEDUSA_BACKEND_URL, key: process.env.MEDUSA_ADMIN_API_KEY, demo: process.env.ATELIER_DEMO_STORE };
  process.env.ATELIER_DEMO_STORE = 'true';
  process.env.DATABASE_URL = database;
  const client = new pg.Client({ connectionString: database });
  await client.connect();
  let unavailable = false;
  const when = (i: number) => new Date(Date.UTC(2026, 11, 3, 12, i)).toISOString();
  const medusa = Array.from({ length: 13 }, (_, i) => ({
    id: 'persisted_' + i, display_id: i + 100, created_at: when(2 * i + 1), status: 'pending', payment_status: 'captured',
    fulfillment_status: 'not_fulfilled', currency_code: 'usd', total: 50, items: [{ title: 'Chair', quantity: 1 }],
  })).reverse();
  await client.query('CREATE SCHEMA IF NOT EXISTS payload');
  await client.query('CREATE TABLE IF NOT EXISTS payload.users(id integer PRIMARY KEY)');
  await client.query(await readFile(new URL('../demo/schema.sql', import.meta.url), 'utf8'));
  const server = createServer((req, res) => {
    const params = new URL(req.url ?? '/', 'http://localhost').searchParams;
    const offset = Number(params.get('offset') ?? 0);
    const limit = Number(params.get('limit') ?? 21);
    const before = params.get('created_at[$lt]');
    const visible = before ? medusa.filter(order => order.created_at < before) : medusa;
    res.writeHead(unavailable ? 503 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(unavailable ? { message: 'fixture unavailable' } : { orders: visible.slice(offset, offset + limit) }));
  }).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    process.env.MEDUSA_BACKEND_URL = 'http://127.0.0.1:' + address.port;
    process.env.MEDUSA_ADMIN_API_KEY = 'fixture-only';
    for (let i = 0; i < 13; i++) {
      await client.query('INSERT INTO payload.demo_orders(receipt,placed_at,lines) VALUES ($1,$2,$3)',
        ['all-orders-test-' + i, when(i * 2), JSON.stringify([{ handle: 'form-lounge-chair', quantity: 1 }])]);
    }
    const first = await (await staffOrders(new URLSearchParams())).json();
    assert.equal(first.source, 'all');
    assert.equal(first.medusaStatus, 'available');
    assert.equal(first.orders.length, 20);
    assert.match(first.nextCursor, /^10:10:\d{13}$/);
    const arrivals = new Date(Number(first.nextCursor.split(':')[2])).toISOString();
    medusa.unshift({ ...medusa[0]!, id: 'new-order', display_id: 999, created_at: arrivals });
    await client.query('INSERT INTO payload.demo_orders(receipt,placed_at,lines) VALUES ($1,$2,$3)',
      ['all-orders-test-new', arrivals, JSON.stringify([{ handle: 'form-lounge-chair', quantity: 1 }])]);
    const second = await (await staffOrders(new URLSearchParams({ cursor: first.nextCursor }))).json();
    const all = [...first.orders, ...second.orders];
    assert.equal(second.hasNext, false);
    assert.deepEqual(all.map(o => new Date(o.date).toISOString()), Array.from({ length: 26 }, (_, i) => when(25 - i)));
    assert.deepEqual(all.map(o => o.origin), Array.from({ length: 26 }, (_, i) => i % 2 === 0 ? 'medusa' : 'demo'));
    assert.ok(all.filter(o => o.origin === 'demo').every(o => o.payment === 'paid'));
    assert.equal((await staffOrders(new URLSearchParams({ cursor: 'bad' }))).status, 400);

    const refreshed = await (await staffOrders(new URLSearchParams())).json();
    assert.equal(refreshed.orders[0].reference, '#999');
    assert.equal(refreshed.orders[1].origin, 'demo');
    assert.equal(refreshed.orders[1].date, arrivals);

    unavailable = true;
    const partial = await (await staffOrders(new URLSearchParams())).json();
    assert.equal(partial.medusaStatus, 'unavailable');
    assert.equal(partial.orders.length, 14);
    assert.ok(partial.orders.every((o: { origin: string }) => o.origin === 'demo'));
  } finally {
    const reset = (key: string, value: string | undefined) => value === undefined ? delete process.env[key] : (process.env[key] = value);
    reset('MEDUSA_BACKEND_URL', save.url);
    reset('MEDUSA_ADMIN_API_KEY', save.key);
    reset('ATELIER_DEMO_STORE', save.demo);
    server.close();
    await client.query("DELETE FROM payload.demo_orders WHERE receipt LIKE 'all-orders-test-%'");
    await client.end();
  }
});
