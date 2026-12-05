import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchAdminCustomers, parseCustomersPage } from '../../admin/customers.ts';

const sample = { principalId: '7', page: 2, hasNextPage: false, customers: [{ id: 'a', name: 'Fixture', email: 'fixture@example.invalid', secret: 'discard' }] };

test('directory response discards extra fields and rejects another account, page, and malformed rows', () => {
  assert.deepEqual(parseCustomersPage(sample, '7', 2), {
    page: 2, hasNextPage: false, customers: [{ id: 'a', name: 'Fixture', email: 'fixture@example.invalid' }],
  });
  assert.equal(parseCustomersPage(sample, '9', 2), null);
  assert.equal(parseCustomersPage(sample, '7', 1), null);
  assert.equal(parseCustomersPage({ ...sample, customers: [{ id: 'a' }] }, '7', 2), null);
  assert.equal(parseCustomersPage({ ...sample, customers: [...sample.customers, ...sample.customers] }, '7', 2), null);
});

test('directory loads only via the current same-origin, no-store, no-redirect transport', async () => {
  const signal = new AbortController().signal;
  const result = await fetchAdminCustomers({
    baseUrl: 'https://store.example.invalid', credentials: 'omit',
    headers: async () => ({ Authorization: 'Bearer fixture' }),
  }, '7', 2, signal, async (url, init) => {
    assert.equal(url, 'https://store.example.invalid/payload-api/admin-workspace/customers?page=2');
    assert.deepEqual(init, {
      cache: 'no-store', credentials: 'omit', headers: { Authorization: 'Bearer fixture' }, method: 'GET', redirect: 'error', signal,
    });
    return Response.json(sample);
  });
  assert.equal(result.kind, 'ready');
});

test('directory distinguishes access refusal and clears rather than reusing an unavailable response', async () => {
  for (const [status, expected] of [[401, 'denied'], [403, 'denied'], [503, 'error']] as const) {
    const result = await fetchAdminCustomers({ baseUrl: 'https://store.example.invalid' }, '7', 2, new AbortController().signal,
      async () => Response.json({ token: 'discard' }, { status }));
    assert.deepEqual(result, { kind: expected });
  }
  const controller = new AbortController();
  assert.deepEqual(await fetchAdminCustomers({ baseUrl: 'https://store.example.invalid', headers: async () => {
    controller.abort();
    return { Authorization: 'Bearer stale-fixture' };
  } }, '7', 2, controller.signal, async () => assert.fail('Canceled request must not send')), { kind: 'error' });
});

test('directory search sends name/email only in a private body and retains the matching page', async () => {
  const signal = new AbortController().signal;
  const term = 'fixture@example.invalid';
  const result = await fetchAdminCustomers({ baseUrl: 'https://store.example.invalid' }, '7', 2, signal, async (url, init) => {
    assert.equal(url, 'https://store.example.invalid/payload-api/admin-workspace/customers/search');
    assert.deepEqual(init, { method: 'POST', redirect: 'error', cache: 'no-store', signal,
      credentials: undefined, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page: 2, term }) });
    return Response.json(sample);
  }, term);
  assert.equal(result.kind, 'ready');
});
