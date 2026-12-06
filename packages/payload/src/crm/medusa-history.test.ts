import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MedusaAdminEnv } from '../inbox/medusa-admin.ts';
import { ORDER_FIELDS, ordersPath, readCommerceHistory, RETURN_FIELDS, returnsPath } from './medusa-history.ts';

describe('Medusa order history', () => {
  const env: MedusaAdminEnv = { backendUrl: 'https://medusa.test', apiKey: 'test-key', regionId: undefined, salesChannelId: undefined };

  it('asks for one customer’s orders and those orders’ returns, with fixed fields', () => {
    const orders = new URL(ordersPath('cus_A'), 'https://x');
    assert.equal(orders.pathname, '/admin/orders');
    assert.equal(orders.searchParams.get('customer_id'), 'cus_A');
    assert.equal(orders.searchParams.get('fields'), ORDER_FIELDS);
    assert.equal(orders.searchParams.get('order'), '-created_at');
    const returns = new URL(returnsPath(['order_1', 'order_2']), 'https://x');
    assert.deepEqual(returns.searchParams.getAll('order_id[]'), ['order_1', 'order_2']);
    assert.equal(returns.searchParams.get('fields'), RETURN_FIELDS);
  });

  it('states why there is no history without Medusa or a link, and calls nothing', async () => {
    const never: typeof fetch = async () => assert.fail('no call expected');
    assert.deepEqual(await readCommerceHistory(undefined, 'cus_A', { fetchImpl: never }), { state: 'not_configured' });
    assert.deepEqual(await readCommerceHistory(env, null, { fetchImpl: never }), { state: 'not_linked' });
    assert.deepEqual(await readCommerceHistory(env, '', { fetchImpl: never }), { state: 'not_linked' });
  });

  it('drops any order or return that is not the customer’s', async () => {
    const fetchImpl: typeof fetch = async (input) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.pathname === '/admin/orders') {
        return Response.json({
          orders: [
            { id: 'order_1', display_id: 1, status: 'pending', created_at: '2026-11-01T00:00:00.000Z', currency_code: 'USD', total: 10, customer_id: 'cus_A' },
            { id: 'order_X', display_id: 2, status: 'pending', created_at: '2026-11-02T00:00:00.000Z', currency_code: 'usd', total: 99, customer_id: 'cus_B' },
          ],
          count: 3,
        });
      }
      assert.deepEqual(url.searchParams.getAll('order_id[]'), ['order_1']);
      return Response.json({ returns: [{ id: 'ret_1', order_id: 'order_1', status: 'requested', created_at: '2026-11-03T00:00:00.000Z' }, { id: 'ret_X', order_id: 'order_X', status: 'requested' }] });
    };
    const history = await readCommerceHistory(env, 'cus_A', { fetchImpl });
    assert.equal(history.state, 'ok');
    if (history.state !== 'ok') return;
    assert.deepEqual(history.orders.map((o) => [o.id, o.currencyCode, o.total]), [['order_1', 'usd', 10]]);
    assert.deepEqual(history.returns.map((r) => r.id), ['ret_1']);
    assert.equal(history.hasMoreOrders, true);
    assert.equal(history.orders[0]!.adminUrl, 'https://medusa.test/app/orders/order_1');
    assert.ok(!JSON.stringify(history).includes(env.apiKey));
  });

  it('does not link malformed order identifiers or non-TLS remote staff hosts', async () => {
    const fetchImpl: typeof fetch = async (input) => new URL(String(input)).pathname === '/admin/orders'
      ? Response.json({ orders: [
        { id: 'order_1', payment_status: 'captured', customer_id: 'cus_A' },
        { id: 'order_/../settings', customer_id: 'cus_A' },
      ] })
      : Response.json({ returns: [] });
    const healthy = await readCommerceHistory(env, 'cus_A', { fetchImpl });
    assert.equal(healthy.state, 'ok');
    if (healthy.state !== 'ok') assert.fail('expected orders');
    assert.deepEqual(healthy.orders.map((order) => [order.adminUrl, order.paymentStatus]), [
      ['https://medusa.test/app/orders/order_1', 'captured'], [null, null],
    ]);
    const noTls = await readCommerceHistory({ ...env, backendUrl: 'http://medusa.test' }, 'cus_A', { fetchImpl });
    assert.equal(noTls.state, 'ok');
    if (noTls.state !== 'ok') assert.fail('expected orders');
    assert.ok(noTls.orders.every((order) => order.adminUrl === null));
  });

  it('reports Medusa failures without throwing or naming the customer', async () => {
    const messages: string[] = [];
    const down: typeof fetch = async () => Response.json({ message: 'boom' }, { status: 500 });
    const history = await readCommerceHistory(env, 'cus_SECRET', { fetchImpl: down, onError: (m) => messages.push(m) });
    assert.deepEqual(history, { state: 'unavailable', message: 'The store did not answer.' });
    assert.equal(messages.length, 1);
    assert.ok(!messages[0]!.includes('cus_SECRET'), messages[0]);
    const refused: typeof fetch = async () => Response.json({ message: 'no' }, { status: 401 });
    assert.deepEqual(await readCommerceHistory(env, 'cus_A', { fetchImpl: refused }), { state: 'unavailable', message: 'The store refused the history request.' });
  });
});
