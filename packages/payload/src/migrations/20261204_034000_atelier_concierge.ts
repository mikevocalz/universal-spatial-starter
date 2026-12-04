import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export const schemaSql = `
-- Private tables: no anonymous or Payload collection REST access.
CREATE SCHEMA atelier_concierge;
REVOKE ALL ON SCHEMA atelier_concierge FROM PUBLIC;
CREATE TABLE atelier_concierge.budget (
  tenant text NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL CHECK (period_end > period_start),
  verified_until timestamptz NOT NULL CHECK (verified_until <= period_end),
  cap_micros bigint NOT NULL CHECK (cap_micros BETWEEN 0 AND 9007199254740991),
  voice_micros bigint CHECK (voice_micros BETWEEN 1 AND 9007199254740991),
  video_micros bigint CHECK (video_micros BETWEEN 1 AND 9007199254740991),
  max_seconds integer NOT NULL CHECK (max_seconds BETWEEN 1 AND 900),
  PRIMARY KEY (tenant, period_start)
);
CREATE TABLE atelier_concierge.lease (
  id uuid PRIMARY KEY,
  tenant text NOT NULL,
  customer text NOT NULL,
  conversation text NOT NULL,
  request_id uuid NOT NULL,
  mode text NOT NULL CHECK (mode IN ('voice','video')),
  state text NOT NULL DEFAULT 'reserved' CHECK (state IN ('reserved','active','closing','settled')),
  worker text,
  stop_reason text,
  period_start timestamptz NOT NULL,
  reserved_micros bigint NOT NULL CHECK (reserved_micros BETWEEN 1 AND 9007199254740991),
  actual_micros bigint CHECK (actual_micros BETWEEN 0 AND 9007199254740991),
  expires_at timestamptz NOT NULL,
  CHECK ((state='settled') = (actual_micros IS NOT NULL)),
  CHECK (state<>'active' OR worker IS NOT NULL),
  UNIQUE (tenant,customer,request_id),
  FOREIGN KEY (tenant,period_start) REFERENCES atelier_concierge.budget (tenant,period_start)
);
CREATE UNIQUE INDEX one_unsettled_lease_per_customer ON atelier_concierge.lease (tenant,customer) WHERE state <> 'settled';
CREATE INDEX concierge_lease_period ON atelier_concierge.lease (tenant,period_start);
REVOKE ALL ON ALL TABLES IN SCHEMA atelier_concierge FROM PUBLIC;
`;

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(schemaSql));
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE atelier_concierge.lease;
    DROP TABLE atelier_concierge.budget;
    DROP SCHEMA atelier_concierge;`);
}
