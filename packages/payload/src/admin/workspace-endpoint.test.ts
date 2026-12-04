import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PayloadRequest } from 'payload';
import { adminWorkspaceAccessEndpoint, adminWorkspaceEndpoint } from './workspace-endpoint.ts';

const admin = { collection: 'users', id: 47, role: 'admin' };
function fixture(user: unknown, row: unknown = admin, failure = false) {
  const calls: Array<Record<string, unknown>> = [];
  const req = {
    user,
    payload: {
      async findByID(args: Record<string, unknown>) {
        calls.push(args);
        if (failure) throw new Error('PRIVATE_DIAGNOSTIC');
        return row;
      },
      async count(args: Record<string, unknown>) {
        calls.push(args);
        return { totalDocs: args.collection === 'consultation-slots' ? 3 : 2 };
      },
    },
  } as unknown as PayloadRequest;
  return { calls, run: (endpoint = adminWorkspaceEndpoint) => endpoint.handler(req) };
}

test('read surface is private, admin-only, and returns only counts', async () => {
  const f = fixture(admin, { ...admin, privateEmail: 'test@example.invalid' });
  const response = await f.run();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.deepEqual(await response.json(), { principalId: "47", bookedConsultations: 3, failedWebhookEvents: 2 });
  assert.deepEqual(f.calls[0]?.select, { role: true });
  assert.equal(f.calls[0]?.id, admin.id);
  assert.ok(f.calls.slice(1).every(call => call.overrideAccess === false && call.user === admin));
});
test('anonymous, customer, staff and machine identities read no dashboard data', async () => {
  for (const [user, status] of [
    [null, 401], [{ ...admin, collection: 'service-accounts' }, 401],
    ...['customer', 'designer', 'sales-rep', 'ops', 'merchandiser', 'new-role'].map(role => [{ ...admin, role }, 403]),
  ] as const) {
    const f = fixture(user);
    assert.equal((await f.run()).status, status);
    assert.equal(f.calls.length, 0);
  }
});
test('revoked, removed, mismatched or unavailable admin is denied before counts', async () => {
  for (const row of [{ ...admin, role: 'ops' }, { ...admin, id: 48 }, null]) {
    const f = fixture(admin, row);
    assert.equal((await f.run()).status, 403);
    assert.equal(f.calls.length, 1);
  }
  const outage = fixture(admin, admin, true);
  const response = await outage.run();
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'overview_unavailable' });
  assert.equal(outage.calls.length, 1);
});


test('the menu probe returns only its principal and performs no collection reads beyond the fresh role', async () => {
  const allowed = fixture(admin);
  const response = await allowed.run(adminWorkspaceAccessEndpoint);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { principalId: '47' });
  assert.equal(allowed.calls.length, 1);
  const refused = fixture(admin, { ...admin, role: 'ops' });
  assert.equal((await refused.run(adminWorkspaceAccessEndpoint)).status, 403);
});
