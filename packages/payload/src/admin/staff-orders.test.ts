import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import type { PayloadRequest } from 'payload';
import { staffOrdersEndpoint } from './staff-orders.ts';
import { staffOrderSalesperson } from '../../../app/admin/staff-orders.ts';

function request(role: string, storedRole = role, query = '', collection = 'users') {
  return { url: 'https://atelier.example/payload-api/admin-workspace/orders?' + query, user: { collection, id: 7, role },
    payload: { findByID: async () => ({ id: 7, role: storedRole }) } } as unknown as PayloadRequest;
}

test('order management rejects customers, service tokens and staff whose role changed', async () => {
  for (const [req, status] of [[request('customer'), 403], [request('admin', 'customer'), 403], [request('admin', 'admin', '', 'service-accounts'), 401]] as const) {
    const result = await staffOrdersEndpoint.handler(req);
    assert.equal(result.status, status);
    assert.match(result.headers.get('cache-control')!, /no-store/);
  }
});

test('Medusa order list reads the requested page and only exposes display fields', async () => {
  const env = { url: process.env.MEDUSA_BACKEND_URL, key: process.env.MEDUSA_ADMIN_API_KEY };
  let path = '';
  let attributionReady = true;
  const server = createServer((req, res) => {
    assert.equal(req.headers.authorization, 'Basic fixture-only');
    res.setHeader('content-type', 'application/json');
    if (req.url?.startsWith('/admin/order-salespeople?')) {
      assert.equal(new URL(req.url, 'http://localhost').searchParams.get('ids'), 'order_demo1,order_demo2');
      res.statusCode = attributionReady ? 200 : 404;
      res.end(JSON.stringify(attributionReady ? { salespeople: [{ order_id: 'order_demo1', name: 'Avery Lee', email: 'private' }] } : {}));
      return;
    }
    path = req.url ?? '';
    res.end(JSON.stringify({ orders: [{ id: 'order_demo1', display_id: 8, created_at: '2026-12-01', status: 'pending',
      payment_status: 'captured', fulfillment_status: 'not_fulfilled', currency_code: 'usd', total: 56,
      customer_id: 'private', sales_channel: { name: 'ATELIER Web' }, items: [{ title: 'Chair', quantity: 2 }] },
    { id: 'order_demo2', display_id: 7, created_at: '2026-12-01', sales_channel: { name: 'ATELIER App' } }] }));
  }).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    process.env.MEDUSA_BACKEND_URL = 'http://127.0.0.1:' + address.port;
    process.env.MEDUSA_ADMIN_API_KEY = 'fixture-only';
    const result = await staffOrdersEndpoint.handler(request('ops', 'ops', 'source=medusa&page=2'));
    assert.equal(result.status, 200);
    const body = await result.json();
    assert.equal(body.source, 'medusa');
    assert.equal(body.orders[0].reference, '#8');
    assert.deepEqual(body.orders[0].items, [{ name: 'Chair', quantity: 2 }]);
    assert.match(body.orders[0].adminUrl, /\/app\/orders\/order_demo1$/);
    assert.ok(!JSON.stringify(body).includes('private'));
    assert.equal(staffOrderSalesperson(body.orders[0]), 'Avery Lee', 'POS attribution beats the web channel');
    assert.equal(staffOrderSalesperson(body.orders[1]), 'Online');
    assert.equal(staffOrderSalesperson({ ...body.orders[0], origin: 'demo', salesperson: { kind: 'online' } }), 'Online');
    attributionReady = false;
    const legacy = await (await staffOrdersEndpoint.handler(request('ops', 'ops', 'source=medusa&page=2'))).json();
    assert.equal(legacy.orders.length, 2);
    assert.equal(staffOrderSalesperson(legacy.orders[0]), 'Not verified');
    assert.equal(new URL(path, 'http://localhost').searchParams.get('offset'), '20');
  } finally {
    server.close();
    if (env.url === undefined) delete process.env.MEDUSA_BACKEND_URL; else process.env.MEDUSA_BACKEND_URL = env.url;
    if (env.key === undefined) delete process.env.MEDUSA_ADMIN_API_KEY; else process.env.MEDUSA_ADMIN_API_KEY = env.key;
  }
});
