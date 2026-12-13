// The M5 migration (bags out, wishlists in) run up, down and up again against
// a real Postgres. Runs when ATELIER_TEST_DATABASE_URL names a database this
// test may wipe (its "payload" schema is dropped first); skips otherwise.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Payload } from 'payload';
import { applyTestEnv } from './load-config.ts';

const databaseUrl = process.env.ATELIER_TEST_DATABASE_URL;
const MIGRATION = '20261130_020000_m5_wishlists_drop_bags';

/** The test drops the "payload" schema, so it refuses any database that is not a local one named *_test. */
function assertThrowaway(url: string): void {
  const parsed = new URL(url);
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(parsed.hostname);
  if (!local || !/_test$/.test(parsed.pathname)) {
    throw new Error(`ATELIER_TEST_DATABASE_URL must name a local database ending in _test; got host ${parsed.hostname}, database ${parsed.pathname}.`);
  }
}

type Execute = (query: Parameters<Payload['db']['drizzle']['execute']>[0]) => Promise<{ rows: Record<string, unknown>[] }>;

describe('M5 wishlist migration on Postgres', { skip: databaseUrl === undefined ? 'ATELIER_TEST_DATABASE_URL is not set' : false }, () => {
  let payload: Payload;
  let execute: Execute;
  let sql: typeof import('@payloadcms/db-postgres').sql;
  let migration: { up: (args: never) => Promise<void>; down: (args: never) => Promise<void> };

  /** Column name and type of each column, in table order; empty when the table is absent. */
  async function columns(table: string): Promise<string[]> {
    const result = await execute(sql`
      SELECT column_name, data_type, is_nullable FROM information_schema.columns
      WHERE table_schema = 'payload' AND table_name = ${table} ORDER BY ordinal_position`);
    return result.rows.map((row) => `${String(row.column_name)} ${String(row.data_type)}${row.is_nullable === 'NO' ? ' not null' : ''}`);
  }

  /** Primary, foreign and unique keys; Postgres 18 also lists NOT NULL, which `columns` covers. */
  async function constraints(table: string): Promise<string[]> {
    const result = await execute(sql`
      SELECT conname FROM pg_constraint WHERE conrelid = to_regclass(${`payload.${table}`}) AND contype IN ('p', 'f', 'u') ORDER BY conname`);
    return result.rows.map((row) => String(row.conname));
  }

  const BAGS = ['id integer not null', 'customer_id integer not null', 'updated_at timestamp with time zone not null', 'created_at timestamp with time zone not null'];
  const BAGS_ITEMS = ['_order integer not null', '_parent_id integer not null', 'id character varying not null', 'product_id character varying not null', 'variant_id character varying', 'quantity numeric not null'];
  const BAGS_RELS = ['id integer not null', 'order integer', 'parent_id integer not null', 'path character varying not null', 'users_id integer', 'service_accounts_id integer'];

  async function assertNewState(): Promise<void> {
    for (const table of ['bags', 'bags_items', 'bags_rels']) assert.deepEqual(await columns(table), [], `${table} should be gone`);
    assert.deepEqual(await columns('wishlists'), BAGS, 'wishlists');
    assert.deepEqual(await columns('wishlists_items'), ['_order integer not null', '_parent_id integer not null', 'id character varying not null', 'product_id character varying not null']);
    const locks = await columns('payload_locked_documents_rels');
    assert.ok(locks.includes('wishlists_id integer') && !locks.some((c) => c.startsWith('bags_id')), locks.join(', '));
  }

  before(async () => {
    assertThrowaway(databaseUrl!);
    process.env.DATABASE_URL = databaseUrl!;
    applyTestEnv();
    const payloadModule = await import('payload');
    const { default: built } = await import('../payload.config.ts');
    payload = await payloadModule.getPayload({ config: await built });
    ({ sql } = await import('@payloadcms/db-postgres'));
    const drizzle = payload.db.drizzle;
    execute = (query) => drizzle.execute<Record<string, unknown>>(query);
    // The concierge migrations create a schema outside "payload"; drop it too so they rerun.
    await execute(sql`DROP SCHEMA IF EXISTS "atelier_concierge" CASCADE`);
    await execute(sql`DROP SCHEMA IF EXISTS "payload" CASCADE`);
    const { migrations } = await import('../migrations/index.ts');
    // Exercise M5 against its historical schema before newer migrations change row IDs.
    const index = migrations.findIndex(m => m.name === MIGRATION);
    assert.ok(index >= 0);
    await payload.db.migrate({ migrations: migrations.slice(0, index + 1) as never });
    migration = migrations.find((m) => m.name === MIGRATION)!;
    assert.ok(migration, `${MIGRATION} is not registered in src/migrations/index.ts`);
  });

  after(async () => {
    await payload?.destroy();
  });

  /** Runs one migration step in its own transaction, as `payload migrate` does. */
  async function step(direction: 'up' | 'down'): Promise<void> {
    await payload.db.drizzle.transaction(async (tx) => {
      await migration[direction]({ db: tx, payload, req: {} } as never);
    });
  }

  it('drops the bags tables and creates the wishlists tables', async () => {
    await assertNewState();
  });

  it('rolls back to the bags tables as they were, then forward again', async () => {
    await step('down');
    for (const table of ['wishlists', 'wishlists_items', 'wishlists_rels']) assert.deepEqual(await columns(table), [], `${table} should be gone`);
    assert.deepEqual(await columns('bags'), BAGS);
    assert.deepEqual(await columns('bags_items'), BAGS_ITEMS);
    assert.deepEqual(await columns('bags_rels'), BAGS_RELS);
    assert.deepEqual(await constraints('bags'), ['bags_customer_id_users_id_fk', 'bags_pkey']);
    assert.deepEqual(await constraints('bags_items'), ['bags_items_parent_id_fk', 'bags_items_pkey']);
    assert.deepEqual(await constraints('bags_rels'), ['bags_rels_parent_fk', 'bags_rels_pkey', 'bags_rels_service_accounts_fk', 'bags_rels_users_fk']);
    const index = await execute(sql`SELECT indexdef FROM pg_indexes WHERE schemaname = 'payload' AND indexname = 'bags_customer_idx'`);
    assert.match(String(index.rows[0]?.indexdef), /UNIQUE INDEX/);
    assert.ok((await columns('payload_locked_documents_rels')).includes('bags_id integer'));

    await step('up');
    await assertNewState();
  });

  it('serves wishlists once the migration is back up', async () => {
    const { migrations } = await import('../migrations/index.ts');
    const upgrade = migrations.findIndex(m => m.name === '20261213_165000_payload_row_ids');
    assert.ok(upgrade > 0);
    await payload.db.migrate({ migrations: migrations.slice(0, upgrade) as never });
    // Optional storefront extensions installed outside the baseline migrations.
    await execute(sql`
      ALTER TABLE payload.pages_blocks_bento_modules ADD COLUMN source_position numeric;
      CREATE TABLE payload.products_blocks_bento (id varchar PRIMARY KEY, _parent_id integer NOT NULL, _path text);
      CREATE TABLE payload.products_blocks_bento_modules (
        id varchar PRIMARY KEY, _parent_id varchar NOT NULL REFERENCES payload.products_blocks_bento(id) ON DELETE CASCADE,
        source_position numeric, action_href text
      );
      CREATE TABLE payload.blog_posts_sections (id varchar PRIMARY KEY, _parent_id integer NOT NULL, inline_format jsonb);
      INSERT INTO payload.blog_posts_sections VALUES ('section', 1, '{"version":1}');
      INSERT INTO payload.products_blocks_bento VALUES ('parent', 7, 'hero');
      INSERT INTO payload.products_blocks_bento_modules VALUES ('child', 'parent', 4, '/shop');
    `);
    await payload.db.migrate({ migrations: migrations as never });
    const nested = await execute(sql`
      SELECT p._uuid AS parent, m._uuid AS child, m.action_href, m.source_position::int AS position
      FROM payload.products_blocks_bento p JOIN payload.products_blocks_bento_modules m ON m._parent_id = p.id
    `);
    assert.deepEqual(nested.rows, [{ parent: 'parent', child: 'child', action_href: '/shop', position: 4 }]);
    assert.ok((await columns('pages_blocks_bento_modules')).includes('source_position numeric'));
    const journal = await execute(sql`SELECT _uuid, inline_format FROM payload.blog_posts_sections`);
    assert.deepEqual(journal.rows, [{ _uuid: 'section', inline_format: { version: 1 } }]);
    await execute(sql`DELETE FROM payload.products_blocks_bento WHERE _uuid = 'parent'`);
    assert.deepEqual((await execute(sql`SELECT id FROM payload.products_blocks_bento_modules`)).rows, []);
    const user = await payload.create({
      collection: 'users',
      data: { email: 'migration@example.com', name: 'Migration', role: 'customer', emailVerified: true } as never,
      overrideAccess: true,
    });
    const row = await payload.create({ collection: 'wishlists', data: { customer: user.id, items: [{ productId: 'prod_01AFTER' }] }, overrideAccess: true });
    assert.deepEqual((row.items as { productId: string }[]).map((item) => item.productId), ['prod_01AFTER']);
    await assert.rejects(
      payload.create({ collection: 'wishlists', data: { customer: user.id, items: [] }, overrideAccess: true }),
      'a second wishlist for one customer',
    );
    await assert.rejects(
      payload.update({ collection: 'wishlists', id: row.id, data: { items: [{ productId: 'prod_01A' }, { productId: 'prod_01A' }] }, overrideAccess: true }),
      (error: { data?: { errors?: { message: string }[] } }) => (error.data?.errors ?? []).some((e) => /twice/.test(e.message)),
    );
  });
});
