import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avatarWorker, conciergeAvatarEndpoints } from './concierge-avatar-endpoints.ts';

const secret = 'w'.repeat(40);
const workerEnv = {
  ATELIER_CONCIERGE_AVATAR_ENABLED: 'true',
  ATELIER_AVATAR_WORKER_URL: 'http://127.0.0.1:8787',
  ATELIER_AVATAR_WORKER_SECRET: secret,
};
const customer = (id: number) => ({ collection: 'users', role: 'customer', id });
const request = (method: string, user: unknown) =>
  Object.assign(new Request('https://atelier.invalid/payload-api/atelier-concierge/avatar', { method: method.toUpperCase() }), { user }) as never;

function endpoints(reply: () => Response | Promise<Response>, configured = true, env: NodeJS.ProcessEnv = { NODE_ENV: 'test' }) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const list = conciergeAvatarEndpoints(() => (configured ? avatarWorker({ ...workerEnv, ...env }) : undefined), async (url, init) => {
    calls.push({ url: String(url), init });
    return reply();
  }, () => env);
  return { calls, get: list.find((e) => e.method === 'get')!, post: list.find((e) => e.method === 'post')! };
}

test('only signed-in customers reach the worker', async () => {
  const { calls, get, post } = endpoints(() => Response.json({}, { status: 201 }));
  for (const user of [null, { ...customer(1), collection: 'service-accounts' }, { ...customer(1), role: 'admin' }, customer(0)]) {
    assert.equal((await get.handler(request('get', user))).status, 401);
    assert.equal((await post.handler(request('post', user))).status, 401);
  }
  assert.equal(calls.length, 0);
});

test('reports availability and refuses when the worker is not configured', async () => {
  const on = endpoints(() => Response.json({}));
  const off = endpoints(() => Response.json({}), false);
  assert.deepEqual(await (await on.get.handler(request('get', customer(5)))).json(), { available: true });
  const disabled = await off.get.handler(request('get', customer(5)));
  assert.equal(disabled.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await disabled.json(), { available: false });
  assert.equal((await off.post.handler(request('post', customer(5)))).status, 503);
  assert.equal(off.calls.length, 0);
});

test('the demo storefront exposes only the same dedicated accounts as text and fails closed', async () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    ATELIER_DEMO_STORE: 'true',
    ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED: 'true',
    ATELIER_GEMINI_API_KEY: 'test-key-not-a-credential',
    ATELIER_GEMINI_TEXT_MODEL: 'gemini-test',
    ATELIER_CONCIERGE_TEXT_DAILY_LIMIT: '8',
    ATELIER_AVATAR_WORKER_URL: 'https://worker.example.test',
    ATELIER_AVATAR_WORKER_SECRET: secret,
  };
  const { calls, get, post } = endpoints(() =>
    Response.json({ url: 'wss://room.example.test', token: 'participant' }, { status: 201 }), true, env);
  for (const settings of [{}, { ATELIER_CONCIERGE_TEXT_DEMO_CUSTOMER_IDS: '42,invalid' },
    { ATELIER_CONCIERGE_TEXT_AUDIENCE: 'customers' }]) {
    delete env.ATELIER_CONCIERGE_TEXT_DEMO_CUSTOMER_IDS;
    delete env.ATELIER_CONCIERGE_TEXT_AUDIENCE;
    Object.assign(env, settings);
    assert.deepEqual(await (await get.handler(request('get', customer(42)))).json(), { available: false });
    assert.equal((await post.handler(request('post', customer(42)))).status, 503);
  }
  delete env.ATELIER_CONCIERGE_TEXT_AUDIENCE;
  env.ATELIER_CONCIERGE_TEXT_DEMO_CUSTOMER_IDS = '42';
  // Neither of the former private switches can activate the paired demo.
  env.ATELIER_CONCIERGE_PRIVATE_TEXT_DEMO_ENABLED = 'true';
  env.ATELIER_CONCIERGE_PRIVATE_AVATAR_DEMO_ENABLED = 'true';
  delete env.ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED;
  assert.deepEqual(await (await get.handler(request('get', customer(42)))).json(), { available: false });
  assert.equal((await post.handler(request('post', customer(42)))).status, 503);
  env.ATELIER_CONCIERGE_AVATAR_ENABLED = 'false';
  env.ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED = 'TRUE';
  assert.equal((await post.handler(request('post', customer(42)))).status, 503);
  env.ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED = 'true';
  const masked = await get.handler(request('get', customer(41)));
  assert.deepEqual(await masked.json(), { available: false });
  assert.equal(masked.headers.get('cache-control'), 'private, no-store');
  assert.equal((await post.handler(request('post', customer(41)))).status, 503);
  assert.equal(calls.length, 0);
  assert.deepEqual(await (await get.handler(request('get', customer(42)))).json(), { available: true });
  assert.equal((await post.handler(request('post', customer(42)))).status, 201);
  assert.equal(calls.length, 1);
  env.ATELIER_CONCIERGE_TEXT_DEMO_CUSTOMER_IDS = '41';
  assert.equal((await post.handler(request('post', customer(42)))).status, 503);
  assert.equal(calls.length, 1);
});

test('forwards only the authenticated customer id with the worker secret and returns the room', async () => {
  const { calls, post } = endpoints(() => Response.json({ url: 'wss://room.example.test', token: 'participant' }, { status: 201 }));
  const response = await post.handler(request('post', customer(42)));
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { url: 'wss://room.example.test', token: 'participant' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.url, 'http://127.0.0.1:8787/sessions');
  assert.equal(calls[0]!.init?.redirect, 'error');
  assert.equal(new Headers(calls[0]!.init?.headers).get('authorization'), `Bearer ${secret}`);
  assert.deepEqual(JSON.parse(String(calls[0]!.init?.body)), { customer: '42' });
});

test('maps the worker cap and per-customer limit, and hides everything else', async () => {
  const cases: [Response | (() => never), number][] = [
    [Response.json({ error: 'existing-session' }, { status: 409 }), 409],
    [Response.json({ error: 'capacity' }, { status: 429 }), 429],
    [Response.json({ error: 'unavailable' }, { status: 502 }), 503],
    [Response.json({ url: 'ws://plain', token: 't' }, { status: 201 }), 503],
    [Response.json({ url: 'wss://room', token: '' }, { status: 201 }), 503],
    [new Response('not json', { status: 201 }), 503],
    [() => { throw new TypeError('connect ECONNREFUSED'); }, 503],
  ];
  for (const [reply, status] of cases) {
    const { post } = endpoints(() => (typeof reply === 'function' ? reply() : reply));
    const response = await post.handler(request('post', customer(7)));
    assert.equal(response.status, status);
    assert.doesNotMatch(await response.text(), /ECONNREFUSED|ws:\/\/plain|wwww/);
  }
});

test('worker settings are off unless explicitly enabled with a long secret and an http(s) URL', () => {
  const env = { ATELIER_CONCIERGE_AVATAR_ENABLED: 'true', ATELIER_AVATAR_WORKER_URL: 'http://127.0.0.1:8787', ATELIER_AVATAR_WORKER_SECRET: secret };
  assert.equal(avatarWorker(env)?.url.href, 'http://127.0.0.1:8787/sessions');
  assert.equal(avatarWorker({ ...env, ATELIER_CONCIERGE_AVATAR_ENABLED: 'false',
    ATELIER_CONCIERGE_PRIVATE_AVATAR_DEMO_ENABLED: 'true' }), undefined);
  assert.equal(avatarWorker({ ...env, ATELIER_AVATAR_WORKER_SECRET: 'short' }), undefined);
  assert.equal(avatarWorker({ ...env, ATELIER_AVATAR_WORKER_URL: 'file:///etc/passwd' }), undefined);
  assert.equal(avatarWorker({ ...env, ATELIER_AVATAR_WORKER_URL: 'not a url' }), undefined);
});
