import assert from 'node:assert/strict';
import { test } from 'node:test';
import { conciergeAvatarEndpoints } from './concierge-avatar-endpoints.ts';
import { conciergeTextEndpoints } from './concierge-text-endpoints.ts';

const settings = {
  ATELIER_DEMO_STORE: 'true',
  ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED: 'true',
  ATELIER_CONCIERGE_TEXT_ENABLED: 'true',
  ATELIER_CONCIERGE_AVATAR_ENABLED: 'true',
  ATELIER_CONCIERGE_PRIVATE_TEXT_DEMO_ENABLED: 'true',
  ATELIER_CONCIERGE_PRIVATE_AVATAR_DEMO_ENABLED: 'true',
  ATELIER_CONCIERGE_TEXT_AUDIENCE: 'demo',
  ATELIER_CONCIERGE_TEXT_DEMO_CUSTOMER_IDS: '42',
  ATELIER_GEMINI_API_KEY: 'test-key-not-a-credential',
  ATELIER_GEMINI_TEXT_MODEL: 'gemini-test',
  ATELIER_CONCIERGE_TEXT_DAILY_LIMIT: '8',
  ATELIER_AVATAR_WORKER_SECRET: 'test-worker-'.repeat(4),
  ATELIER_AVATAR_WORKER_URL: 'https://worker.example.test',
} as const;

test('the real demo handlers expose both modes or neither, and never send for a denied customer', async (t) => {
  const saved = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  t.mock.method(globalThis, 'fetch', () => assert.fail('no provider traffic is allowed'));
  let reads = 0;
  const lanes = {
    text: conciergeTextEndpoints(undefined, () => ({
      async query() { reads++; return { rows: [], rowCount: 0 }; },
      async connect() { return assert.fail('no turns may be reserved in this test'); },
    })),
    avatar: conciergeAvatarEndpoints(),
  };
  const request = async (lane: keyof typeof lanes, method: 'get' | 'post', user: unknown) => {
    const response = await lanes[lane].find((route) => route.method === method)!.handler(
      Object.assign(new Request('https://atelier.invalid/demo', { method: method.toUpperCase() }), { user }) as never,
    );
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    return { status: response.status, available: (await response.json()).available };
  };
  const customer = { collection: 'users', role: 'customer', id: 42 };
  for (const [label, override] of [
    ['text was staged but video was not', {
      ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED: undefined,
      ATELIER_CONCIERGE_PRIVATE_AVATAR_DEMO_ENABLED: undefined,
      ATELIER_AVATAR_WORKER_URL: undefined,
      ATELIER_AVATAR_WORKER_SECRET: undefined,
    }],
    ['old switches only', { ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED: undefined }],
    ['not explicitly true', { ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED: 'TRUE' }],
    ['missing worker URL', { ATELIER_AVATAR_WORKER_URL: undefined }],
    ['invalid worker secret', { ATELIER_AVATAR_WORKER_SECRET: 'short' }],
    ['non-HTTPS demo worker', { ATELIER_AVATAR_WORKER_URL: 'http://worker.example.test' }],
    ['URL with embedded credentials', { ATELIER_AVATAR_WORKER_URL: 'https://name:password@worker.example.test' }],
    ['missing text key', { ATELIER_GEMINI_API_KEY: undefined }],
    ['invalid Gemini model', { ATELIER_GEMINI_TEXT_MODEL: 'invalid' }],
    ['invalid quota', { ATELIER_CONCIERGE_TEXT_DAILY_LIMIT: '0' }],
    ['no designated customer', { ATELIER_CONCIERGE_TEXT_DEMO_CUSTOMER_IDS: undefined }],
    ['not a private audience', { ATELIER_CONCIERGE_TEXT_AUDIENCE: 'customers' }],
  ] as const) {
    Object.assign(process.env, settings);
    for (const [key, value] of Object.entries(override)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    for (const lane of ['text', 'avatar'] as const) {
      assert.deepEqual(await request(lane, 'get', customer), { status: 200, available: false }, label);
      assert.equal((await request(lane, 'post', customer)).status, 503, label);
    }
  }
  Object.assign(process.env, settings);
  delete process.env.ATELIER_CONCIERGE_PRIVATE_TEXT_DEMO_ENABLED;
  delete process.env.ATELIER_CONCIERGE_PRIVATE_AVATAR_DEMO_ENABLED;
  for (const lane of ['text', 'avatar'] as const) {
    assert.equal((await request(lane, 'get', null)).status, 401);
    assert.deepEqual(await request(lane, 'get', { ...customer, id: 43 }), { status: 200, available: false });
    assert.equal((await request(lane, 'post', { ...customer, id: 43 })).status, 503);
  }
  assert.equal(reads, 0);
  for (const lane of ['text', 'avatar'] as const) {
    assert.deepEqual(await request(lane, 'get', customer), { status: 200, available: true });
  }
  assert.equal(reads, 1);
});
