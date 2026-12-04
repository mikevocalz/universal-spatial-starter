import { sql } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import { DEPLOYMENT_MARKER_KEY, type MarkerStore } from './claim.ts';

type Result = { rows: { data?: unknown }[] };

/** Keeps the existing private KV row and compares/writes in one SQL statement. */
export function postgresMarkerStore(db: Payload['db']): MarkerStore {
  const { drizzle } = db as unknown as { drizzle?: { execute(query: ReturnType<typeof sql>): Promise<Result> } };
  if (!drizzle) throw new Error('Business ownership requires the Payload Postgres adapter.');
  return {
    async get() {
      const result = await drizzle.execute(sql`SELECT "data" FROM "payload"."payload_kv" WHERE "key" = ${DEPLOYMENT_MARKER_KEY}`);
      return result.rows[0]?.data ?? null;
    },
    async compareAndSet(expected, next) {
      const encoded = JSON.stringify(next);
      const result = expected === null
        ? await drizzle.execute(sql`
            INSERT INTO "payload"."payload_kv" ("key", "data")
            VALUES (${DEPLOYMENT_MARKER_KEY}, ${encoded}::jsonb)
            ON CONFLICT ("key") DO NOTHING RETURNING "data"`)
        : await drizzle.execute(sql`
            UPDATE "payload"."payload_kv"
            SET "data" = ${encoded}::jsonb
            WHERE "key" = ${DEPLOYMENT_MARKER_KEY} AND "data" = ${JSON.stringify(expected)}::jsonb
            RETURNING "data"`);
      return result.rows.length === 1;
    },
  };
}
