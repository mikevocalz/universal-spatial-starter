// Unit tests for the CRM's pure parts: scope, filters, CSV cells, the
// activity timeline and the Medusa history reader. The endpoints themselves
// run against Postgres in src/__tests__/crm.integration.test.ts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MedusaAdminEnv } from '../inbox/medusa-admin.ts';
import { buildActivity, csvCell, parseFilters } from './endpoints.ts';
import { ORDER_FIELDS, ordersPath, readCommerceHistory, RETURN_FIELDS, returnsPath } from './medusa-history.ts';
import { crmNotesRead, crmPermissions, crmScope, customerWhere, staffSeesCustomer } from './policy.ts';

const user = (role: string, id = 7) => ({ id, role, collection: 'users' });

describe('CRM scope', () => {
  it('gives managers every customer, advisors their own, and everyone else nothing', () => {
    assert.deepEqual(crmScope(user('admin')), { kind: 'all' });
    assert.deepEqual(crmScope(user('ops')), { kind: 'all' });
    assert.deepEqual(crmScope(user('sales-rep')), { kind: 'assigned', advisorId: 7 });
    assert.deepEqual(crmScope(user('designer')), { kind: 'assigned', advisorId: 7 });
    for (const who of [user('merchandiser'), user('customer'), null, { id: 7, role: 'admin', collection: 'service-accounts' }]) {
      assert.deepEqual(crmScope(who), { kind: 'none' });
    }
  });

  it('always limits the query to customers, and an advisor to their own', () => {
    assert.deepEqual(customerWhere({ kind: 'all' }), { and: [{ role: { equals: 'customer' } }] });
    assert.deepEqual(customerWhere({ kind: 'assigned', advisorId: 7 }, [{ name: { like: 'a' } }]), {
      and: [{ role: { equals: 'customer' } }, { name: { like: 'a' } }, { advisor: { equals: 7 } }],
    });
    assert.equal(customerWhere({ kind: 'none' }), undefined);
  });

  it('decides field reads per document', () => {
    assert.equal(staffSeesCustomer(user('sales-rep'), { role: 'customer', advisor: 7 }), true);
    assert.equal(staffSeesCustomer(user('sales-rep'), { role: 'customer', advisor: { id: 7 } }), true);
    assert.equal(staffSeesCustomer(user('sales-rep'), { role: 'customer', advisor: 8 }), false);
    assert.equal(staffSeesCustomer(user('admin'), { role: 'sales-rep' }), false, 'staff rows are not CRM records');
    assert.equal(staffSeesCustomer(user('merchandiser'), { role: 'customer', advisor: 7 }), false);
  });

  it('scopes notes through the customer’s advisor', () => {
    assert.equal(crmNotesRead({ req: { user: user('ops') } } as never), true);
    assert.deepEqual(crmNotesRead({ req: { user: user('designer') } } as never), { 'customer.advisor': { equals: 7 } });
    assert.equal(crmNotesRead({ req: { user: user('customer') } } as never), false);
  });

  it('keeps export and reassignment to managers', () => {
    assert.deepEqual(crmPermissions(user('sales-rep')), { canAddNote: true, canEditSegments: true, canAssignAdvisor: false, canEditLocation: false, canExport: false });
    assert.deepEqual(crmPermissions(user('ops')), { canAddNote: true, canEditSegments: true, canAssignAdvisor: true, canEditLocation: true, canExport: true });
    assert.equal(crmPermissions(user('merchandiser')).canAddNote, false);
  });
});

describe('CRM filters', () => {
  const parse = (query: string) => parseFilters(new URLSearchParams(query), 7);

  it('builds a query from each filter', () => {
    const parsed = parse('q=ada&segment=vip&advisor=me&consent=email&linked=true');
    assert.ok(parsed.ok);
    assert.deepEqual(parsed.where, [
      { or: [{ name: { like: 'ada' } }, { email: { like: 'ada' } }] },
      { segments: { in: ['vip'] } },
      { advisor: { equals: 7 } },
      { 'communication.email': { equals: true } },
      { medusaCustomerId: { exists: true } },
    ]);
    assert.deepEqual(parsed.describe, { q: 'set', segment: 'vip', advisor: 'me', consent: 'email', linked: 'true' });
  });

  it('never records the search text, and refuses unknown values', () => {
    const parsed = parse('q=someone%40example.com');
    assert.ok(parsed.ok && parsed.describe.q === 'set');
    for (const query of ['segment=whale', 'advisor=everyone', 'consent=fax', 'linked=maybe', `q=${'x'.repeat(121)}`]) {
      assert.equal(parse(query).ok, false, query);
    }
  });
});

describe('CSV cells', () => {
  it('quotes every cell and neutralises formula prefixes', () => {
    assert.equal(csvCell('Ada'), '"Ada"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell('=1+1'), `"'=1+1"`);
    assert.equal(csvCell('+44 20'), `"'+44 20"`);
    assert.equal(csvCell('-2'), `"'-2"`);
    assert.equal(csvCell('@SUM(A1)'), `"'@SUM(A1)"`);
    assert.equal(csvCell(null), '""');
    assert.equal(csvCell(true), '"true"');
  });
});

describe('activity timeline', () => {
  it('merges every source newest first', () => {
    const activity = buildActivity({
      orders: [{ id: 'o1', displayId: 12, createdAt: '2026-11-02T00:00:00.000Z', status: 'completed' }],
      returns: [{ id: 'r1', createdAt: '2026-11-04T00:00:00.000Z', status: 'received' }],
      quotes: [{ id: 'q1', title: 'Sofa', createdAt: '2026-11-01T00:00:00.000Z', status: 'sent' }],
      appointments: [{ id: 'a1', startsAt: '2026-11-05T00:00:00.000Z', status: 'booked' }],
      conversations: [{ id: 'c1', subject: 'Hi', lastMessageAt: null, createdAt: '2026-11-03T00:00:00.000Z' }],
      notes: [{ id: 'n1', kind: 'call', createdAt: '2026-11-06T00:00:00.000Z' }],
    });
    assert.deepEqual(activity.map((a) => a.kind), ['note', 'appointment', 'return', 'conversation', 'order', 'quote']);
    assert.equal(activity.find((a) => a.kind === 'order')!.label, 'Order #12 completed');
    assert.equal(activity[0]!.label, 'Call logged');
  });
});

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
    const never = (() => assert.fail('no call expected')) as unknown as typeof fetch;
    assert.deepEqual(await readCommerceHistory(undefined, 'cus_A', { fetchImpl: never }), { state: 'not_configured' });
    assert.deepEqual(await readCommerceHistory(env, null, { fetchImpl: never }), { state: 'not_linked' });
    assert.deepEqual(await readCommerceHistory(env, '', { fetchImpl: never }), { state: 'not_linked' });
  });

  it('drops any order or return that is not the customer’s', async () => {
    const fetchImpl = (async (input: string) => {
      const url = new URL(input);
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
    }) as unknown as typeof fetch;
    const history = await readCommerceHistory(env, 'cus_A', { fetchImpl });
    assert.equal(history.state, 'ok');
    if (history.state !== 'ok') return;
    assert.deepEqual(history.orders.map((o) => [o.id, o.currencyCode, o.total]), [['order_1', 'usd', 10]]);
    assert.deepEqual(history.returns.map((r) => r.id), ['ret_1']);
    assert.equal(history.hasMoreOrders, true);
  });

  it('reports Medusa failures without throwing or naming the customer', async () => {
    const messages: string[] = [];
    const down = (async () => Response.json({ message: 'boom' }, { status: 500 })) as unknown as typeof fetch;
    const history = await readCommerceHistory(env, 'cus_SECRET', { fetchImpl: down, onError: (m) => messages.push(m) });
    assert.deepEqual(history, { state: 'unavailable', message: 'The store did not answer.' });
    assert.equal(messages.length, 1);
    assert.ok(!messages[0]!.includes('cus_SECRET'), messages[0]);
    const refused = (async () => Response.json({ message: 'no' }, { status: 401 })) as unknown as typeof fetch;
    assert.deepEqual(await readCommerceHistory(env, 'cus_A', { fetchImpl: refused }), { state: 'unavailable', message: 'The store refused the history request.' });
  });
});
