import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adminAccess, adminOverview, type AdminWorkspaceStore } from './workspace-endpoint.ts';

const admin = { collection: 'users', id: 47, role: 'admin' };
function fixture(row: unknown = admin, failure = false) {
  const calls: string[] = [];
  const store: AdminWorkspaceStore = {
    async currentUser(id) {
      calls.push(`user:${id}`);
      if (failure) throw new Error('PRIVATE_DIAGNOSTIC');
      return row;
    },
    async countBookedConsultations() {
      calls.push('booked');
      return 3;
    },
    async countFailedWebhookEvents() {
      calls.push('failed');
      return 2;
    },
  };
  return { calls, store };
}

test('read surface is private, admin-only, and returns only counts', async () => {
  const f = fixture({ ...admin, privateEmail: 'test@example.invalid' });
  const response = await adminOverview(admin, f.store);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.deepEqual(await response.json(), { principalId: '47', bookedConsultations: 3, failedWebhookEvents: 2 });
  assert.deepEqual(f.calls, ['user:47', 'booked', 'failed']);
});

test('anonymous, customer, staff and machine identities read no dashboard data', async () => {
  for (const [user, status] of [
    [null, 401], [{ ...admin, collection: 'service-accounts' }, 401], [{ id: 47, role: 'admin' }, 401],
    ...['customer', 'designer', 'sales-rep', 'ops', 'merchandiser', 'new-role'].map((role) => [{ ...admin, role }, 403] as const),
  ] as const) {
    const f = fixture();
    assert.equal((await adminOverview(user, f.store)).status, status);
    assert.deepEqual(f.calls, []);
  }
});

test('revoked, removed, mismatched or unavailable admin is denied before counts', async () => {
  for (const row of [{ ...admin, role: 'ops' }, { ...admin, id: 48 }, null]) {
    const f = fixture(row);
    assert.equal((await adminOverview(admin, f.store)).status, 403);
    assert.deepEqual(f.calls, ['user:47']);
  }
  const outage = fixture(admin, true);
  const response = await adminOverview(admin, outage.store);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'overview_unavailable' });
  assert.deepEqual(outage.calls, ['user:47']);
});

test('the menu probe returns only its principal and performs no collection reads beyond the fresh role', async () => {
  const allowed = fixture();
  const response = await adminAccess(admin, allowed.store);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { principalId: '47' });
  assert.deepEqual(allowed.calls, ['user:47']);
  const refused = fixture({ ...admin, role: 'ops' });
  assert.equal((await adminAccess(admin, refused.store)).status, 403);
});

test('a profile without consultations keeps its authorized webhook overview available', async () => {
  const f = fixture();
  delete f.store.countBookedConsultations;
  const response = await adminOverview(admin, f.store);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { principalId: '47', bookedConsultations: null, failedWebhookEvents: 2 });
  assert.deepEqual(f.calls, ['user:47', 'failed']);
});
