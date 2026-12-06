import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import pg from 'pg';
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
    process.env.TWILIO_AUTH_TOKEN = 'fixture';
    process.env.TWILIO_FROM_NUMBER = '+12025550110';
    const client = new pg.Client({ connectionString: database });
    await client.connect();
    const received: string[] = [];
    const fetchBefore = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      assert.equal(String(url), 'https://api.twilio.com/2010-04-01/Accounts/fixture/Messages.json');
      received.push(new URLSearchParams(String(init?.body)).get('Body')!);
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
