// Reads each migration's SQL without a database and checks for two failures
// that show up on a fresh Neon branch: a first migration that uses the
// "payload" schema before creating it, and a down() that drops a
// constraint an earlier CASCADE has already removed.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as rowIDs from '../migrations/20261213_165000_payload_row_ids.ts';
import { migrations } from '../migrations/index.ts';

type Chunk = { value?: unknown; queryChunks?: Chunk[] };

/** Flattens a drizzle `sql` template (bound values are placeholders) back to text. */
function sqlText(query: Chunk): string {
  if (typeof query === 'string') return '?';
  if (Array.isArray(query.queryChunks)) return query.queryChunks.map(sqlText).join('');
  if (Array.isArray(query.value)) return query.value.join('');
  if (typeof query.value === 'string') return query.value;
  throw new Error(`Unexpected SQL chunk: ${JSON.stringify(query)}`);
}

async function capture(run: (args: never) => Promise<void>): Promise<string> {
  // The row conversion reads live column metadata. Audit its DDL directly here
  // and exercise the full transaction in the Postgres tests.
  if (run === rowIDs.up) {
    for (const table of rowIDs.plan.tables) assert.equal(table.schema, 'payload');
    return [...rowIDs.plan.createStatements, ...rowIDs.plan.indexStatements].join('\n');
  }
  const statements: string[] = [];
  const db = {
    execute: async (query: Chunk) => {
      statements.push(sqlText(query));
    },
  };
  // A data migration would write through the Local API; those calls resolve
  // as no-ops so only raw SQL is inspected.
  const payload = new Proxy({}, { get: () => async () => ({ docs: [], totalDocs: 0 }) });
  await run({ db, payload, req: {} } as never);
  return statements.join('\n');
}

/** Splits a migration body into statements, dropping comments and blanks. */
function statementsOf(body: string): string[] {
  return body
    .split(';')
    .map((s) => s.replace(/--[^\n]*/g, '').trim())
    .filter(Boolean);
}

describe('Payload migration SQL on a fresh database', () => {
  it('has at least the initial migration', () => {
    assert.ok(migrations.length >= 1);
  });

  it('creates the "payload" schema before the first migration references it', async () => {
    const first = migrations[0]!;
    const statements = statementsOf(await capture(first.up));
    const firstUse = statements.findIndex((s) => /"payload"\./.test(s));
    const create = statements.findIndex((s) => /^CREATE SCHEMA IF NOT EXISTS "?payload"?$/i.test(s));
    assert.ok(create >= 0, 'CREATE SCHEMA IF NOT EXISTS "payload" missing from the first up()');
    assert.ok(create < firstUse, 'the schema is used before it is created');
  });

  it('writes every table into the "payload" schema, never public', async () => {
    for (const migration of migrations) {
      const statements = statementsOf(await capture(migration.up));
      const unqualified = statements.filter((s) => /^CREATE TABLE (IF NOT EXISTS )?"(?!payload")[^"]+"\s*\(/i.test(s));
      assert.deepEqual(unqualified, [], migration.name);
    }
  });

  for (const migration of migrations) {
    if (migration.down === rowIDs.down) {
      it('rejects a lossy row-ID rollback', async () => {
        await assert.rejects(rowIDs.down(), /pre-upgrade backup/);
      });
      continue;
    }
    it(`${migration.name} down() never drops a constraint that an earlier CASCADE already removed`, async () => {
      const statements = statementsOf(await capture(migration.down));
      const firstCascade = statements.findIndex((s) => /^DROP TABLE .* CASCADE$/i.test(s));
      if (firstCascade < 0) return;
      const unsafe = statements.slice(firstCascade + 1).filter((s) => /DROP CONSTRAINT (?!IF EXISTS)/i.test(s));
      assert.deepEqual(unsafe, []);
    });
  }
});
