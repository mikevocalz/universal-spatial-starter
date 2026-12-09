import assert from 'node:assert/strict';
import { test } from 'node:test';
import { conciergeTextAudience } from './concierge-text-audience.ts';
import { conciergeTextEndpoints } from './concierge-text-endpoints.ts';

const field = 'ATELIER_CONCIERGE_TEXT_DEMO_CUSTOMER_IDS';
const testEnv = { NODE_ENV: 'test' } as const;

test('the demo requires a bounded list of real integer customer IDs', () => {
  assert.deepEqual(conciergeTextAudience({ ...testEnv, [field]: '22, 31,22,2147483647' }), new Set([22, 31, 2147483647]));
  for (const list of ['', ' ', '22,', '22,*', '22,1e2', '22,0', '22,-1', '22,2147483648',
    Array.from({ length: 21 }, (_, i) => i + 1).join(',')]) {
    assert.equal(conciergeTextAudience({ ...testEnv, [field]: list }), undefined, list);
  }
  assert.equal(conciergeTextAudience(testEnv), undefined);
  assert.equal(conciergeTextAudience({ ...testEnv, ATELIER_CONCIERGE_TEXT_AUDIENCE: 'typo', [field]: '22' }), undefined);
});

test('explicit customer rollout is not accepted on the demo storefront or with a conflicting list', () => {
  const settings = { ...testEnv, ATELIER_CONCIERGE_TEXT_AUDIENCE: 'customers' };
  assert.equal(conciergeTextAudience(settings), null);
  assert.equal(conciergeTextAudience({ ...settings, ATELIER_DEMO_STORE: 'true' }), undefined);
  assert.equal(conciergeTextAudience({ ...settings, [field]: '22' }), undefined);
});

test('only the allowlisted session can open the text panel or reach its send flow', async (t) => {
  const env = {
    ATELIER_DEMO_STORE: 'true',
    ATELIER_CONCIERGE_TEXT_AUDIENCE: 'demo',
    [field]: '22',
    ATELIER_CONCIERGE_TEXT_ENABLED: 'true',
    ATELIER_CONCIERGE_PRIVATE_TEXT_DEMO_ENABLED: 'true',
    ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED: 'false',
    ATELIER_AVATAR_WORKER_URL: 'https://worker.example.test',
    ATELIER_AVATAR_WORKER_SECRET: 'test-worker-'.repeat(4),
    ATELIER_CONCIERGE_PRIVATE_AVATAR_DEMO_ENABLED: 'true',
    ATELIER_GEMINI_API_KEY: 'unit-test-not-a-credential',
    ATELIER_GEMINI_TEXT_MODEL: 'gemini-test-model',
    ATELIER_CONCIERGE_TEXT_DAILY_LIMIT: '4',
  };
  const original = Object.fromEntries(Object.keys(env).map((name) => [name, process.env[name]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [name, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  t.mock.method(globalThis, 'fetch', () => assert.fail('no provider call in this test'));
  const calls: { sql: string; values: unknown[] | undefined }[] = [];
  const routes = conciergeTextEndpoints(undefined, () => ({
    async query(sql, values) {
      calls.push({ sql, values });
      return { rows: [], rowCount: 0 };
    },
    async connect() { return assert.fail('no quota reservation in this test'); },
  }));
  const request = (method: 'get' | 'post' | 'delete', id: number, role = 'customer', collection = 'users') => {
    const isPost = method === 'post';
    return routes.find((route) => route.method === method)!.handler(Object.assign(
      new Request('https://atelier.invalid/payload-api/atelier-concierge/text', {
        method: method.toUpperCase(),
        body: isPost ? JSON.stringify({ userId: 22, prompt: 'Unit test', consent: false }) : undefined,
      }),
      { user: { id, role, collection } },
    ) as never);
  };
  for (const [role, collection] of [['designer', 'users'], ['customer', 'service-accounts']]) {
    assert.equal((await request('get', 22, role, collection)).status, 401);
    assert.equal((await request('post', 22, role, collection)).status, 401);
  }
  // Ignoring both old private switches keeps text off until the paired release.
  assert.deepEqual(await (await request('get', 22)).json(), { available: false, turns: [] });
  assert.equal((await request('post', 22)).status, 503);
  assert.equal(calls.length, 0);
  process.env.ATELIER_CONCIERGE_TEXT_ENABLED = 'false';
  process.env.ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED = 'TRUE';
  assert.equal((await request('post', 22)).status, 503);
  process.env.ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED = 'true';
  const notSelected = await request('get', 31);
  assert.equal(notSelected.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await notSelected.json(), { available: false, turns: [] });
  assert.equal((await request('post', 31)).status, 503);
  assert.equal(calls.length, 0);
  assert.deepEqual(await (await request('get', 22)).json(), { available: true, turns: [] });
  assert.deepEqual(calls.map((call) => call.values), [[22, 24]]);
  assert.equal((await request('post', 22)).status, 400);

  process.env.ATELIER_DEMO_STORE = 'false';
  assert.deepEqual(await (await request('get', 22)).json(), { available: false, turns: [] });
  process.env.ATELIER_CONCIERGE_TEXT_ENABLED = 'true';
  assert.deepEqual(await (await request('get', 22)).json(), { available: true, turns: [] });
  process.env.ATELIER_DEMO_STORE = 'true';
  process.env[field] = '31';
  assert.deepEqual(await (await request('get', 22)).json(), { available: false, turns: [] });
  assert.equal((await request('post', 22)).status, 503);
  assert.equal(calls.length, 2);
  assert.deepEqual(await (await request('delete', 22)).json(), { cleared: true });
  assert.match(calls[2]!.sql, /WHERE customer_id=\$1/);
  assert.deepEqual(calls[2]!.values, [22]);
});
