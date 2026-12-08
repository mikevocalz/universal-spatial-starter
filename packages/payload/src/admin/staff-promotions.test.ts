import assert from 'node:assert/strict';
import test from 'node:test';
import type { PayloadRequest } from 'payload';
import { staffPromotionsEndpoint } from './staff-promotions.ts';

function request(role: string, storedRole = role, query = '', collection = 'users') {
  return { url: 'http://localhost/payload-api/admin-workspace/promotions?' + query,
    user: { collection, id: 1, role }, payload: { findByID: async () => ({ id: 1, role: storedRole }) },
  } as unknown as PayloadRequest;
}

test('staff promotions reject customer, service token, revoked role and arbitrary query', async () => {
  for (const [req, status] of [[request('customer'), 403], [request('admin', 'customer'), 403],
    [request('admin', 'admin', '', 'service-accounts'), 401], [request('ops', 'ops', 'kind=promotions&limit=1000'), 400],
    [request('ops', 'ops', 'kind=campaigns&page=2&page=3'), 400]] as const) {
    const result = await staffPromotionsEndpoint.handler(req);
    assert.equal(result.status, status);
    assert.match(result.headers.get('cache-control')!, /no-store/);
  }
});

test('staff promotions use only fixed Admin reads, never expose private rule values, and do not fake empty success', async () => {
  const oldUrl = process.env.MEDUSA_BACKEND_URL, oldKey = process.env.MEDUSA_ADMIN_API_KEY, before = globalThis.fetch;
  const restore = (name: string, v: string | undefined) => { if (v === undefined) delete process.env[name]; else process.env[name] = v; };
  let mode = 'normal';
  try {
    delete process.env.MEDUSA_ADMIN_API_KEY;
    const missing = await (await staffPromotionsEndpoint.handler(request('ops'))).json();
    assert.equal(missing.state, 'not-configured');
    process.env.MEDUSA_BACKEND_URL = 'https://medusa.example.test';
    process.env.MEDUSA_ADMIN_API_KEY = 'fixture-only';
    globalThis.fetch = async (input, init) => {
      assert.equal(new Headers(init?.headers).get('authorization'), 'Basic fixture-only');
      assert.equal(init?.method, 'GET');
      const url = new URL(String(input));
      assert.equal(url.searchParams.get('limit'), '20');
      if (mode === 'bad') return Response.json({ count: 1, promotions: [{}] });
      if (url.pathname === '/admin/promotions') {
        assert.equal(url.searchParams.get('offset'), '20');
        return Response.json({ count: 42, promotions: [{ id: 'promo_x', code: 'WELCOME', status: 'active',
          is_automatic: false, campaign: { name: 'Winter' }, rules: { email: 'private' } }] });
      }
      assert.equal(url.pathname, '/admin/campaigns');
      return Response.json({ count: 1, campaigns: [{ id: 'camp_x', name: 'Winter', campaign_identifier: 'winter',
        starts_at: '2020-01-01', ends_at: '2020-01-02' }] });
    };
    const promos = await (await staffPromotionsEndpoint.handler(request('ops', 'ops', 'page=2'))).json();
    assert.deepEqual(promos, { state: 'ready', rows: [{ id: 'promo_x', title: 'WELCOME', detail: 'Code · Winter', status: 'active' }],
      hasNext: true, manageUrl: 'https://medusa.example.test/app/promotions' });
    const campaigns = await (await staffPromotionsEndpoint.handler(request('ops', 'ops', 'kind=campaigns'))).json();
    assert.deepEqual(campaigns.rows, [{ id: 'camp_x', title: 'Winter', detail: 'winter', status: 'Ended' }]);
    mode = 'bad';
    const failed = await (await staffPromotionsEndpoint.handler(request('ops'))).json();
    assert.equal(failed.state, 'unavailable');
  } finally {
    globalThis.fetch = before;
    restore('MEDUSA_BACKEND_URL', oldUrl);
    restore('MEDUSA_ADMIN_API_KEY', oldKey);
  }
});
