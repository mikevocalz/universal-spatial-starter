import assert from 'node:assert/strict';
import test from 'node:test';
import type { PayloadRequest } from 'payload';
import { applyTestEnv, loadConfig } from './load-config.ts';

test('a restaurant deployment registers consultations but denies all public handlers and writes', async () => {
  applyTestEnv({ BUSINESS_SLUG: 'lunch-counter', BUSINESS_INDUSTRY: 'restaurant' });
  const config = await loadConfig();
  const request = { payload: { config }, user: { id: 1, role: 'admin' }, headers: new Headers({ 'x-business-slug': 'atelier' }) } as unknown as PayloadRequest;

  assert.ok(Array.isArray(config.endpoints));
  const capabilities = config.endpoints.find((entry) => entry.path === '/business-capabilities');
  assert.ok(capabilities);
  const response = await capabilities.handler(request);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { slug: 'lunch-counter', industry: 'restaurant', consultations: false });

  const slots = config.collections.find((entry) => entry.slug === 'consultation-slots');
  assert.ok(slots);
  assert.equal(slots.admin.hidden, true);
  for (const operation of ['read', 'create', 'update', 'delete'] as const) {
    assert.equal(await slots.access[operation]?.({ req: request, slug: slots.slug }), false);
  }
  assert.ok(Array.isArray(slots.endpoints));
  const guarded = slots.endpoints.filter(({ path }) => ['/open', '/mine', '/:id/book', '/:id/cancel', '/:id/join'].includes(path));
  assert.equal(guarded.length, 5);
  for (const endpoint of guarded) {
    // No payload/db/provider in the request: disabled handlers return before those reads/writes.
    assert.equal((await endpoint.handler(request)).status, 404);
  }
});
