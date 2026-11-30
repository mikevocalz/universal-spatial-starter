import assert from 'node:assert/strict';
import test from 'node:test';
import { messageCursorFilter, messageCursorToken, parseMessageCursor } from './cursor.ts';
import { readMessages } from './endpoints.ts';
import type { PayloadRequest } from 'payload';
import { applyTestEnv } from '../__tests__/load-config.ts';

const at = '2026-11-30T17:05:04.123Z';

test('message cursors round-trip exactly and remain compatible with timestamp-only URLs', () => {
  assert.deepEqual(parseMessageCursor(at), { at });
  assert.deepEqual(parseMessageCursor(messageCursorToken({ at, id: 42 })), { at, id: 42 });
  for (const suffix of ['0', '-5', '2147483648', '42~9', '1e3', '']) {
    assert.equal(parseMessageCursor(`${at}~${suffix}`), undefined);
  }
  assert.equal(parseMessageCursor('not a timestamp~42'), undefined);
});

test('live replay and older pages use the ID to break same-millisecond ties', async () => {
  const calls: unknown[] = [];
  const req = { payload: { find: async (request: unknown) => {
    calls.push(request);
    return { docs: [{ id: 43 }, { id: 44 }] };
  } } } as unknown as PayloadRequest;
  assert.deepEqual(await readMessages(req, 7, { after: { at, id: 42 } }), [{ id: 43 }, { id: 44 }]);
  const after = { or: [{ createdAt: { greater_than: at } }, { and: [{ createdAt: { equals: at } }, { id: { greater_than: 42 } }] }] };
  assert.deepEqual(calls[0], { collection: 'messages', where: { and: [{ conversation: { equals: 7 } }, after] }, sort: ['createdAt', 'id'], limit: 50, depth: 0, overrideAccess: true, req });
  assert.deepEqual(await readMessages(req, 7, { before: { at, id: 42 } }), [{ id: 44 }, { id: 43 }]);
  const before = { or: [{ createdAt: { less_than: at } }, { and: [{ createdAt: { equals: at } }, { id: { less_than: 42 } }] }] };
  assert.deepEqual(calls[1], { collection: 'messages', where: { and: [{ conversation: { equals: 7 } }, before] }, sort: ['-createdAt', '-id'], limit: 50, depth: 0, overrideAccess: true, req });
  assert.deepEqual(messageCursorFilter({ at }, 'after'), { createdAt: { greater_than: at } });
});

const databaseUrl = process.env.ATELIER_TEST_DATABASE_URL;
test('Postgres returns every same-millisecond message across both page boundaries', { skip: !databaseUrl }, async () => {
  assert.ok(databaseUrl);
  const url = new URL(databaseUrl);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && /_test$/.test(url.pathname));
  process.env.DATABASE_URL = databaseUrl;
  applyTestEnv();
  const [{ getPayload, createPayloadRequest }, { sql }, { default: config }, { migrations }] = await Promise.all([
    import('payload'), import('@payloadcms/db-postgres'), import('../payload.config.ts'), import('../migrations/index.ts'),
  ]);
  const payload = await getPayload({ config });
  try {
    await payload.db.migrate({ migrations: migrations as never });
    const db = payload.db as unknown as { drizzle: { execute(query: unknown): Promise<{ rows: { id: number }[] }> } };
    const [thread] = (await db.drizzle.execute(sql`
      WITH person AS (
        INSERT INTO "payload"."users" ("name", "email")
        VALUES ('Cursor Test', ${`cursor-${globalThis.crypto.randomUUID()}@example.invalid`}) RETURNING id
      ) INSERT INTO "payload"."conversations" ("subject", "customer_id")
      SELECT 'Same-millisecond test', person.id FROM person RETURNING id
    `)).rows;
    assert.ok(thread);
    await db.drizzle.execute(sql`
      INSERT INTO "payload"."messages" ("conversation_id", "body", "created_at")
      SELECT ${thread.id}, 'Fixture ' || n, ${at}::timestamptz FROM generate_series(1, 55) AS n
    `);
    const req = await createPayloadRequest({ payload });
    const forward = await readMessages(req, thread.id, { after: { at: '2026-11-30T17:05:04.122Z' } });
    assert.equal(forward.length, 50);
    const rest = await readMessages(req, thread.id, { after: { at, id: Number(forward.at(-1)?.id) } });
    assert.equal(rest.length, 5);
    const newest = await readMessages(req, thread.id, {});
    assert.equal(newest.length, 50);
    const oldest = await readMessages(req, thread.id, { before: { at, id: Number(newest[0]?.id) } });
    assert.equal(oldest.length, 5);
    assert.deepEqual([...forward, ...rest].map((m) => m.id), [...oldest, ...newest].map((m) => m.id));
    assert.equal(new Set([...forward, ...rest].map((m) => m.id)).size, 55);
  } finally {
    await payload.destroy();
  }
});
