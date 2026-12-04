import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PayloadRequest } from 'payload';
import { createStorefrontConciergeAdmission } from './concierge-admission.ts';
import type { createConciergeLedger } from './concierge-ledger.ts';

test('storefront admission checks current Better Auth identity, conversation ownership and availability', async () => {
  const calls: unknown[][] = [];
  const read: unknown[] = [];
  let docs = [{ id: 302, customer: 100, status: 'open' }];
  const ledger = { reserve: async (...args: unknown[]) => { calls.push(args); return { allowed: false, reason: 'budget' }; } } as unknown as ReturnType<typeof createConciergeLedger>;
  const open = createStorefrontConciergeAdmission('fixture-shop', ledger, () => ({ voice: true, video: false }));
  const req = (user: unknown) => ({ user, payload: { find: async (args: unknown) => { read.push(args); return { docs }; } } } as unknown as PayloadRequest);
  const id = '3012cc5e-ad7e-4fe1-97bb-c07730b65e5e';
  const customer = { id: 100, role: 'customer', collection: 'users' };
  for (const principal of [null, { ...customer, collection: 'service-accounts' }, { ...customer, role: 'unknown' }]) {
    assert.deepEqual(await open(req(principal), '302', 'voice', id), { allowed: false, reason: 'sign-in' });
  }
  assert.deepEqual(await open(req(customer), '302', 'voice', 'bad-id'), { allowed: false, reason: 'invalid-request' });
  assert.deepEqual(await open(req(customer), '302', 'video', id), { allowed: false, reason: 'unavailable' });
  assert.equal(read.length, 0);
  assert.deepEqual(await open(req({ ...customer, id: 200, role: 'admin' }), '302', 'voice', id), { allowed: false, reason: 'not-found' });
  docs = [{ id: 302, customer: 100, status: 'closed' }];
  assert.deepEqual(await open(req(customer), '302', 'voice', id), { allowed: false, reason: 'not-found' });
  assert.equal(calls.length, 0);
  docs = [{ id: 302, customer: 100, status: 'open' }];
  assert.deepEqual(await open(req(customer), '302', 'voice', id), { allowed: false, reason: 'budget' });
  assert.deepEqual(calls[0]?.[0], { tenant: 'fixture-shop', customer: '100', conversation: '302' });
  assert.equal((read[2] as { overrideAccess: boolean }).overrideAccess, false);
});
