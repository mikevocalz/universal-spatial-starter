import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import pg from 'pg';
import type { PayloadRequest } from 'payload';
import { schemaSql } from '../migrations/20261204_034000_atelier_concierge.ts';
import { textSchemaSql } from '../migrations/20261204_040000_concierge_text.ts';
import { conciergeTextEndpoints } from './concierge-text-endpoints.ts';

const customer = (id: number) => ({ collection: 'users', role: 'customer', id });
const request = (method: string, user: unknown, body?: unknown) => Object.assign(new Request('https://atelier.invalid/payload-api/atelier-concierge/text', {
  method: method.toUpperCase(), body: body ? JSON.stringify(body) : undefined,
  headers: body ? { 'Content-Type': 'application/json' } : undefined,
}), { user }) as unknown as PayloadRequest;

test('custom endpoint refuses anonymous and service accounts; feature defaults off', async () => {
  const endpoint = conciergeTextEndpoints(() => undefined, () => { throw Error('do not use a database'); });
  const get = endpoint.find((i) => i.method === 'get')!;
  const post = endpoint.find((i) => i.method === 'post')!;
  assert.equal((await get.handler(request('get', null))).status, 401);
  assert.equal((await post.handler(request('post', { ...customer(1), collection: 'service-accounts' }))).status, 401);
  const disabled = await get.handler(request('get', customer(1)));
  assert.equal(disabled.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await disabled.json(), { available: false, turns: [] });
  assert.equal((await post.handler(request('post', customer(1)))).status, 503);
});

import { conciergeTestPg } from './concierge-test-db.ts';

const config = conciergeTestPg();
test('auth-derived customer, durable replay, private history and clearing on real PostgreSQL', {
  skip: !config && 'Set CONCIERGE_TEST_PG_SOCKET to a disposable local PostgreSQL server',
  timeout: 25_000,
}, async (t) => {
  assert.ok(config);
  const database = 'atelier_text_' + randomUUID().replaceAll('-', '');
  const control = new pg.Pool({ ...config, max: 1 });
  await control.query('CREATE DATABASE ' + database);
  const pool = new pg.Pool({ ...config, database, max: 12 });
  t.after(async () => {
    await pool.end();
    try { await control.query('DROP DATABASE ' + database); }
    finally { await control.end(); }
  });
  await pool.query(`CREATE SCHEMA payload; CREATE TABLE payload.users(id integer PRIMARY KEY, role text NOT NULL);
    INSERT INTO payload.users VALUES (1, 'customer'), (2, 'customer'), (3, 'designer')`);
  await pool.query(schemaSql);
  await pool.query(textSchemaSql);
  const calls: unknown[] = [];
  let release = () => {};
  let entered = () => {};
  const sent = new Promise<void>((resolve) => { entered = resolve; });
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const endpoint = conciergeTextEndpoints(() => ({
    dailyLimit: 3,
    async generate({ turns, language }) {
      calls.push({ language, turns });
      if (calls.length === 1) { entered(); await gate; }
      return 'Synthetic reply ' + calls.length;
    },
  }), () => pool);
  const send = (who: number, body: unknown) => endpoint.find((i) => i.method === 'post')!.handler(request('post', customer(who), body));
  const history = (who: number) => endpoint.find((i) => i.method === 'get')!.handler(request('get', customer(who)));
  const clear = (who: number) => endpoint.find((i) => i.method === 'delete')!.handler(request('delete', customer(who)));
  const first = { requestId: randomUUID(), prompt: 'First', language: 'auto', consent: true, userId: 2 };
  assert.equal((await send(1, { ...first, consent: false })).status, 400);
  assert.equal((await send(1, { ...first, language: '???' })).status, 400);
  const inFlight = send(1, first);
  await sent;
  try {
    assert.equal((await send(1, first)).status, 409);
    assert.equal((await send(1, { ...first, requestId: randomUUID() })).status, 409);
    assert.equal((await send(1, { ...first, prompt: 'Altered' })).status, 409);
    assert.deepEqual(await (await history(2)).json(), { available: true, turns: [] });
  } finally { release(); }
  assert.equal((await inFlight).status, 201);
  assert.equal((await send(1, first)).status, 200);
  assert.equal(calls.length, 1);
  const second = { ...first, requestId: randomUUID(), prompt: 'Segundo', language: 'es-mx' };
  assert.equal((await send(1, second)).status, 201);
  assert.deepEqual(calls[1], { language: 'es-MX', turns: [
    { role: 'user', text: 'First' }, { role: 'model', text: 'Synthetic reply 1' }, { role: 'user', text: 'Segundo' },
  ] });
  assert.equal((await clear(1)).status, 200);
  assert.deepEqual(await (await history(1)).json(), { available: true, turns: [] });
  assert.equal((await send(1, first)).status, 409);
  const result = await Promise.all([send(2, { ...first, requestId: randomUUID() }), send(1, { ...first, requestId: randomUUID() })]);
  assert.deepEqual(result.map((answer) => answer.status).sort(), [201, 429]);
  await pool.query('DELETE FROM payload.users WHERE id=1');
  assert.equal((await pool.query('SELECT count(*)::int AS count FROM atelier_concierge.text_turn WHERE customer_id=1')).rows[0].count, 0);
  assert.equal((await send(2, { ...first, requestId: randomUUID() })).status, 429);
});
