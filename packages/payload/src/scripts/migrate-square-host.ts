// Explicit operator migration; never runs on application boot or CI with
// production credentials. First apply Payload migrations and provision the
// restricted login role. Credentials belong in a server secret manager.
import pg from 'pg';
import { squarePostgresDatabase } from '../auth/square/postgres.ts';
import { squarePoolAdapter } from '../square-host/database.ts';
import { migrateSquareHost } from '../square-host/migration.ts';

const url = process.env.SQUARE_HOST_MIGRATION_DATABASE_URL;
const role = process.env.SQUARE_DATABASE_ROLE;
if (!url || !role || process.env.SQUARE_HOST_MIGRATION_CONFIRM !== 'apply') {
  throw new Error('Set SQUARE_HOST_MIGRATION_DATABASE_URL, SQUARE_DATABASE_ROLE and explicit SQUARE_HOST_MIGRATION_CONFIRM=apply');
}
const pool = new pg.Pool({ connectionString: url, max: 1 });
try {
  await migrateSquareHost(squarePostgresDatabase(squarePoolAdapter(pool)), role);
  console.log('Square private host schema and restricted grants applied.');
} catch {
  console.error('Square host migration failed; inspect the database securely and retry.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
