import { readFile } from 'node:fs/promises';
import type { SquareDatabase } from '../auth/square/postgres.ts';

/** Run only under a reviewed migration/owner connection, after Payload's
 * migrations. The caller supplies an already-created unprivileged login role.
 * Credentials and role creation are intentionally outside application startup. */
export async function migrateSquareHost(db: SquareDatabase, role: string): Promise<void> {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(role)) throw new Error('Invalid Square service role name');
  const core = await readFile(new URL('../auth/square/schema.sql', import.meta.url), 'utf8');
  const host = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  const quotedRole = '"' + role + '"'; // validated identifier, never user input
  await db.transaction(async (tx) => {
    const result = await tx.query(`SELECT (rolname <> current_user AND NOT rolsuper AND NOT rolcreaterole
      AND NOT rolcreatedb AND NOT rolbypassrls AND rolcanlogin) AS allowed FROM pg_roles WHERE rolname=$1`, [role]);
    if (result.rows[0]?.allowed !== true) throw new Error('Square service role must be a separate unprivileged login');
    await tx.query('CREATE SCHEMA IF NOT EXISTS square_private');
    await tx.query('SET LOCAL search_path TO square_private, pg_catalog');
    await tx.query(core);
    await tx.query(host);
    await tx.query('REVOKE ALL ON SCHEMA square_private FROM PUBLIC');
    await tx.query('REVOKE ALL ON ALL TABLES IN SCHEMA square_private FROM PUBLIC');
    await tx.query('REVOKE ALL ON SCHEMA square_private FROM ' + quotedRole);
    await tx.query('REVOKE ALL ON ALL TABLES IN SCHEMA square_private FROM ' + quotedRole);
    await tx.query('GRANT USAGE ON SCHEMA square_private TO ' + quotedRole);
    await tx.query('GRANT SELECT ON square_host_organization, square_host_membership TO ' + quotedRole);
    await tx.query('GRANT SELECT, INSERT, UPDATE, DELETE ON square_oauth_grant, square_merchant_connection, square_revocation_event TO ' + quotedRole);
    await tx.query('GRANT SELECT, INSERT, UPDATE ON square_host_refresh_alert TO ' + quotedRole);
    await tx.query('GRANT SELECT, INSERT, UPDATE ON square_webhook_delivery TO ' + quotedRole);
    const check = await tx.query(`SELECT NOT has_schema_privilege($1, 'square_private', 'CREATE')
      AND NOT has_table_privilege($1, 'square_private.square_host_organization', 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      AND NOT has_table_privilege($1, 'square_private.square_host_membership', 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS restricted`, [role]);
    if (check.rows[0]?.restricted !== true) throw new Error('Square service role inherits excessive privileges');
  });
}
