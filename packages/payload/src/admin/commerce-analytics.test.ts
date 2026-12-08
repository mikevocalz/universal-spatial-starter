import assert from 'node:assert/strict';
import test from 'node:test';
import { orderCap, orderReport, ordersPath, reportWindow } from './commerce-analytics-report.ts';
import { commerceAnalyticsEndpoint, readCommerceAnalytics } from './commerce-analytics.ts';

const now = Date.parse('2026-12-07T12:00:00.000Z');
const order = (id: number, extras: object = {}) => ({
  id: 'order_' + id, display_id: id, created_at: '2026-12-07T01:00:00.000Z',
  payment_status: 'captured', status: 'completed', currency_code: 'usd', total: 20.75, ...extras,
});

test('UTC range and Medusa query pin a field projection and exclusive cutoff', () => {
  const window = reportWindow('7d', now);
  assert.equal(window.from, '2026-12-01T00:00:00.000Z');
  const q = new URL('https://medusa.test' + ordersPath(window, 50)).searchParams;
  assert.equal(q.get('created_at[$gte]'), window.from);
  assert.equal(q.get('created_at[$lt]'), window.until);
  assert.equal(q.get('offset'), '50');
  assert.doesNotMatch(q.get('fields') ?? '', /customer|email|shipping_address/);
});

test('counts real orders and reports captured amounts separately per currency; never emits PII', () => {
  const report = orderReport(reportWindow('today', now), [
    order(1, { email: 'keep-me-private' }),
    order(2, { currency_code: 'eur', total: 35 }),
    order(3, { status: 'canceled' }),
    order(4, { payment_status: 'partially_refunded' }),
    order(5, { total: undefined }),
  ]);
  assert.equal(report.state, 'ready');
  if (report.state !== 'ready') return;
  assert.equal(report.orders, 5);
  assert.equal(report.captured, 3);
  assert.equal(report.canceled, 1);
  assert.equal(report.missingCapturedAmounts, 1);
  assert.deepEqual(report.capturedByCurrency, [
    { currency: 'EUR', orders: 1, total: 35 },
    { currency: 'USD', orders: 1, total: 20.75 },
  ]);
  assert.deepEqual(report.days, [{ date: '2026-12-07', orders: 5, captured: 3 }]);
  assert.doesNotMatch(JSON.stringify(report), /keep-me-private|order_1/);
});

test('fails closed on mixed-range records, duplicate orders, and oversized data', () => {
  const window = reportWindow('today', now);
  assert.equal(orderReport(window, [order(1), order(1)]).state, 'unavailable');
  assert.equal(orderReport(window, [order(1, { created_at: window.until })]).state, 'unavailable');
  assert.equal(orderReport(window, [order(1, { payment_status: undefined })]).state, 'unavailable');
  assert.equal(orderReport(window, Array.from({ length: orderCap + 1 }, () => order(1))).state, 'too-many');
});

async function withMedusaEnvironment(fn: () => Promise<void>) {
  const previousUrl = process.env.MEDUSA_BACKEND_URL;
  const previousKey = process.env.MEDUSA_ADMIN_API_KEY;
  process.env.MEDUSA_BACKEND_URL = 'https://analytics.medusa.test';
  process.env.MEDUSA_ADMIN_API_KEY = 'fixture';
  try { await fn(); } finally {
    if (previousUrl === undefined) delete process.env.MEDUSA_BACKEND_URL; else process.env.MEDUSA_BACKEND_URL = previousUrl;
    if (previousKey === undefined) delete process.env.MEDUSA_ADMIN_API_KEY; else process.env.MEDUSA_ADMIN_API_KEY = previousKey;
  }
}

test('uses server-only Medusa credentials, reads bounded pages, rejects partial and caps large windows', () =>
  withMedusaEnvironment(async () => {
    const offsets: string[] = [];
    const report = await readCommerceAnalytics('today', {
      now,
      fetchImpl: async (input, init) => {
        const url = new URL(String(input));
        assert.equal(url.origin, 'https://analytics.medusa.test');
        assert.equal(url.pathname, '/admin/orders');
        assert.equal(init?.method, 'GET');
        assert.equal(new Headers(init?.headers).get('authorization'), 'Basic fixture');
        const offset = url.searchParams.get('offset')!;
        offsets.push(offset);
        const rows = offset === '0' ? Array.from({ length: 50 }, (_, i) => order(i + 1)) : [order(51)];
        return Response.json({ orders: rows, count: 51 });
      },
    });
    assert.equal(report.state, 'ready');
    if (report.state === 'ready') assert.equal(report.orders, 51);
    assert.deepEqual(offsets, ['0', '50']);
    const partial = await readCommerceAnalytics('today', { now, fetchImpl: async () => Response.json({ orders: [order(1)], count: 51 }) });
    assert.equal(partial.state, 'unavailable');
    const capped = await readCommerceAnalytics('today', { now, fetchImpl: async () => Response.json({ orders: [order(1)], count: orderCap + 1 }) });
    assert.equal(capped.state, 'too-many');
  }));

type RequestArg = Parameters<typeof commerceAnalyticsEndpoint.handler>[0];
const request = (role?: string, storedRole?: string, query = '', collection = 'users') => ({
  user: role === undefined ? undefined : { collection, role, id: 23 },
  url: 'https://atelier.test/admin-workspace/analytics' + query,
  payload: { findByID: async () => ({ role: storedRole }) },
}) as unknown as RequestArg;

test('analytics endpoint rejects unauthenticated, service, non-manager and revoked roles, and arbitrary input', async () => {
  const run = commerceAnalyticsEndpoint.handler;
  assert.equal((await run(request())).status, 401);
  assert.equal((await run(request('admin', 'admin', '', 'service-accounts'))).status, 401);
  assert.equal((await run(request('sales-rep', 'sales-rep'))).status, 403);
  assert.equal((await run(request('admin', 'customer'))).status, 403);
  assert.equal((await run(request('ops', 'ops', '?period=all'))).status, 400);
  assert.equal((await run(request('admin', 'admin', '?period=7d&period=today'))).status, 400);
  const denied = await run(request('admin', 'admin', '?q=not-an-analytics-query'));
  assert.equal(denied.status, 400);
  assert.equal(denied.headers.get('cache-control'), 'private, no-store');
});
