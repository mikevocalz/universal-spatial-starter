import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PayloadRequest } from 'payload';
import { adminAccess, adminCustomers, adminOverview, adminWorkspaceEndpoint, type AdminWorkspaceStore } from './workspace-endpoint.ts';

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

// Mirrors gateCollection: a disabled module's collection denies every
// access-checked read, administrators included, so only the endpoint's own
// capability flag may keep the overview from touching it.
function payloadRequest(consultationsEnabled: boolean) {
  const reads: { collection: string; overrideAccess: unknown; user: unknown }[] = [];
  const req = {
    user: admin,
    payload: {
      async findByID() { return admin; },
      async count(args: { collection: string; overrideAccess?: boolean; user?: unknown }) {
        reads.push({ collection: args.collection, overrideAccess: args.overrideAccess, user: args.user });
        if (args.collection === 'consultation-slots' && !consultationsEnabled && args.overrideAccess !== true) {
          throw Object.assign(new Error('You are not allowed to perform this action.'), { status: 403 });
        }
        return { totalDocs: args.collection === 'consultation-slots' ? 3 : 2 };
      },
    },
  } as unknown as PayloadRequest;
  return { reads, req };
}

test('the registered overview skips a disabled consultation module without overriding its access', async () => {
  const { reads, req } = payloadRequest(false);
  const response = await adminWorkspaceEndpoint(false).handler(req);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { principalId: '47', bookedConsultations: null, failedWebhookEvents: 2 });
  assert.deepEqual(reads, [{ collection: 'webhook-events', overrideAccess: false, user: admin }]);
});

test('the registered overview counts consultations as the viewer when the module is enabled', async () => {
  const { reads, req } = payloadRequest(true);
  const response = await adminWorkspaceEndpoint(true).handler(req);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { principalId: '47', bookedConsultations: 3, failedWebhookEvents: 2 });
  assert.deepEqual(reads.map(read => read.collection).sort(), ['consultation-slots', 'webhook-events']);
  assert.ok(reads.every(read => read.overrideAccess === false && read.user === admin));
});

test('the customer directory lists only limited fields from customer records', async () => {
  const f = fixture();
  const store = {
    currentUser: f.store.currentUser,
    async findCustomers(page: number) {
      f.calls.push(`page:${page}`);
      return { docs: [
        { id: 9, role: 'customer', name: ' Client ', email: 'client@example.invalid', privateToken: 'never' },
        { id: 10, role: 'ops', name: 'Staff', email: 'staff@example.invalid' },
      ], hasNextPage: true };
    },
  };
  const response = await adminCustomers(admin, store, new URLSearchParams('page=2'));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store, max-age=0');
  assert.deepEqual(await response.json(), {
    principalId: '47', page: 2, customers: [{ id: '9', name: 'Client', email: 'client@example.invalid' }], hasNextPage: true,
  });
  assert.deepEqual(f.calls, ['user:47', 'page:2']);
});

test('customer reads deny invalid paging, non-admins and revoked sessions without querying records', async () => {
  for (const [user, row, query, status] of [
    [null, admin, '', 401],
    [{ ...admin, collection: 'service-accounts' }, admin, '', 401],
    [{ ...admin, role: 'ops' }, admin, '', 403],
    [admin, { ...admin, role: 'ops' }, '', 403],
    [admin, admin, 'page=0', 400],
    [admin, admin, 'page=1&page=2', 400],
    [admin, admin, 'page=10001', 400],
    [admin, admin, 'page=1e3', 400],
  ] as const) {
    const f = fixture(row);
    const response = await adminCustomers(user, { currentUser: f.store.currentUser, async findCustomers() {
      assert.fail('Customer records must not be queried');
    } }, new URLSearchParams(query));
    assert.equal(response.status, status);
  }
});

test('search validates bounds and escapes literal substring before the customer-only store read', async () => {
  const f = fixture();
  const store = { currentUser: f.store.currentUser, async findCustomers(page: number, term?: string) {
    assert.equal(page, 3);
    assert.equal(term, String.raw`Ann\_\%\\a`);
    return { docs: [], hasNextPage: false };
  } };
  const response = await adminCustomers(admin, store, new URLSearchParams(), async () => ({ page: 3, term: '  Ann_%\\a  ' }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { principalId: '47', page: 3, customers: [], hasNextPage: false });
  for (const body of [
    null, { page: 2, term: 'a' }, { page: 2, term: 'a'.repeat(121) }, { page: 2, term: 'na\u0000me' },
    { page: 0, term: 'name' }, { page: 10_001, term: 'name' }, { page: 1.2, term: 'name' },
    { page: 1, term: { name: 'not a string' } },
  ]) assert.equal((await adminCustomers(admin, {
    currentUser: f.store.currentUser, async findCustomers() { assert.fail('Invalid input must not reach the store'); },
  }, new URLSearchParams(), async () => body)).status, 400);
});

test('a revoked administrator cannot read or submit search input to the store', async () => {
  const f = fixture({ ...admin, role: 'customer' });
  const response = await adminCustomers(admin, {
    currentUser: f.store.currentUser, async findCustomers() { assert.fail('revoked'); },
  }, new URLSearchParams(), async () => assert.fail('Do not read search input from a revoked principal'));
  assert.equal(response.status, 403);
});
