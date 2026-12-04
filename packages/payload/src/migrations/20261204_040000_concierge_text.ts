import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export const textSchemaSql = `
CREATE TABLE atelier_concierge.text_turn (
  customer_id integer NOT NULL REFERENCES payload.users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  prompt text CHECK (char_length(prompt) BETWEEN 1 AND 2000),
  reply text CHECK (char_length(reply) BETWEEN 1 AND 2000),
  language text CHECK (char_length(language) BETWEEN 1 AND 64),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'answered', 'failed', 'cleared')),
  PRIMARY KEY (customer_id, request_id),
  CHECK ((state = 'answered') = (reply IS NOT NULL)),
  CHECK ((state IN ('pending', 'answered')) = (prompt IS NOT NULL AND language IS NOT NULL))
);
CREATE INDEX concierge_text_recent ON atelier_concierge.text_turn (customer_id, created_at DESC, request_id);
CREATE INDEX concierge_text_daily ON atelier_concierge.text_turn (created_at);
CREATE TABLE atelier_concierge.text_daily (
  utc_day date PRIMARY KEY,
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 1000)
);
REVOKE ALL ON atelier_concierge.text_turn, atelier_concierge.text_daily FROM PUBLIC;
`;

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(textSchemaSql));
}
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE atelier_concierge.text_turn, atelier_concierge.text_daily;`);
}
