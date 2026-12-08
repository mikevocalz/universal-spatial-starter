// Optional Journal schema. Run before enabling ATELIER_JOURNAL_READ for this database.
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { readDatabaseUrl } from '../env.ts';

const connectionString = readDatabaseUrl(process.env);
if (!connectionString) throw new Error('DATABASE_URL is required.');

const migrations = ['001-journal.sql', '002-cover-photo.sql'];
const client = new pg.Client({ connectionString });
await client.connect();
try {
  await client.query('BEGIN');
  await client.query("SELECT pg_advisory_xact_lock(hashtext('atelier.journal.migrations'))");
  await client.query('CREATE TABLE IF NOT EXISTS payload.journal_schema_migrations (version integer PRIMARY KEY)');
  for (const [index, file] of migrations.entries()) {
    const version = index + 1;
    const applied = await client.query('SELECT version FROM payload.journal_schema_migrations WHERE version = $1', [version]);
    if (applied.rowCount) continue;
    const sql = await readFile(new URL('../blog/migrations/' + file, import.meta.url), 'utf8');
    await client.query(sql);
    await client.query('INSERT INTO payload.journal_schema_migrations (version) VALUES ($1)', [version]);
  }
  await client.query('COMMIT');
  console.log('Journal schema is ready.');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
