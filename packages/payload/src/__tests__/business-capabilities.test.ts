// A restaurant deployment's built config: the modules its template leaves off
// keep their collections registered but deny every access and answer 404 on
// every custom endpoint; the modules it runs are untouched. No database or
// provider is reached: disabled handlers return before any read or write.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { PayloadRequest, SanitizedCollectionConfig } from 'payload';
import { applyTestEnv, loadConfig } from './load-config.ts';

applyTestEnv({ BUSINESS_SLUG: 'lunch-counter', BUSINESS_INDUSTRY: 'restaurant' });
const config = await loadConfig();
// The header names another business: nothing may read it.
const admin = { payload: { config }, user: { id: 1, role: 'admin' }, headers: new Headers({ 'x-business-slug': 'atelier' }) } as unknown as PayloadRequest;
const collection = (slug: string): SanitizedCollectionConfig => {
  const found = config.collections.find((entry) => entry.slug === slug);
  assert.ok(found, slug);
  return found;
};

test('the capability endpoint answers the deployment profile whatever the request asks for', async () => {
  assert.ok(Array.isArray(config.endpoints));
  const capabilities = config.endpoints.find((entry) => entry.path === '/business-capabilities');
  assert.ok(capabilities);
  const response = await capabilities.handler(admin);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { slug: 'lunch-counter', industry: 'restaurant', modules: ['wishlist', 'inbox', 'delivery-tracking', 'kitchen'] });
});

// The collections' own endpoints, as written. Payload appends its built-in
// REST endpoints (find, create, count, ...) when it sanitizes the config;
// those run the collection's access checks, which the gate denies.
const { RoomProjects } = await import('../collections/RoomProjects.ts');
const { MembershipPlans } = await import('../collections/MembershipPlans.ts');
const { ShowroomRooms } = await import('../collections/ShowroomRooms.ts');
const { ConsultationSlots } = await import('../collections/ConsultationSlots.ts');
const disabledCollections = { 'room-projects': RoomProjects, 'membership-plans': MembershipPlans, 'showroom-rooms': ShowroomRooms, 'consultation-slots': ConsultationSlots };
const customEndpoints = (raw: { endpoints?: unknown }) => (Array.isArray(raw.endpoints) ? (raw.endpoints as { method: string; path: string }[]) : []);

test('disabled modules deny every operation and 404 every custom endpoint, even for an admin', async () => {
  for (const [slug, raw] of Object.entries(disabledCollections)) {
    const disabled = collection(slug);
    assert.equal(disabled.admin.hidden, true, slug);
    for (const operation of ['read', 'create', 'update', 'delete'] as const) {
      assert.equal(await disabled.access[operation]?.({ req: admin, slug }), false, `${slug} ${operation}`);
    }
    const registered = Array.isArray(disabled.endpoints) ? disabled.endpoints : [];
    for (const own of customEndpoints(raw)) {
      const endpoint = registered.find((entry) => entry.method === own.method && entry.path === own.path);
      assert.ok(endpoint, `${slug} ${own.method} ${own.path} stays registered`);
      assert.equal((await endpoint.handler(admin)).status, 404, `${slug} ${own.method} ${own.path}`);
    }
  }
  assert.deepEqual(customEndpoints(ConsultationSlots).map(({ method, path }) => `${method.toUpperCase()} ${path}`).sort(), [
    'GET /:id/move-options', 'GET /mine', 'GET /open', 'POST /:id/book', 'POST /:id/cancel', 'POST /:id/join', 'POST /:id/move', 'POST /series',
  ]);
  assert.equal(await collection('showroom-rooms').access.readVersions?.({ req: admin, slug: 'showroom-rooms' }), false);

  assert.ok(Array.isArray(config.endpoints));
  const pieceExport = config.endpoints.find((entry) => entry.path === '/exports/piece');
  assert.ok(pieceExport, 'the configurator export stays registered');
  assert.equal((await pieceExport.handler(admin)).status, 404);
});

test('modules the restaurant runs keep their own access rules', async () => {
  for (const slug of ['wishlists', 'conversations', 'messages', 'quotes']) {
    const enabled = collection(slug);
    assert.notEqual(enabled.admin.hidden, true, slug);
    assert.notEqual(await enabled.access.read({ req: admin, slug }), false, `${slug} read`);
  }
});
