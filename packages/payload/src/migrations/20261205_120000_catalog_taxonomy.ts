import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

// Separate table: no rewrite or publish of any existing Product document.
export const catalogTaxonomySchema = `
  CREATE TABLE "payload"."catalog_taxonomy" (
    "id" serial PRIMARY KEY NOT NULL,
    "external_key" varchar NOT NULL,
    "kind" varchar NOT NULL CHECK ("kind" IN ('category','collection','tag','product')),
    "source_id" varchar NOT NULL,
    "label" varchar NOT NULL,
    "handle" varchar,
    "projection" jsonb NOT NULL CHECK (jsonb_typeof("projection") = 'object'),
    "updated_at" timestamptz(3) DEFAULT now() NOT NULL,
    "created_at" timestamptz(3) DEFAULT now() NOT NULL,
    CONSTRAINT "catalog_taxonomy_external_source" CHECK ("external_key" = "kind" || ':' || "source_id")
  );
  CREATE UNIQUE INDEX "catalog_taxonomy_external_key_idx" ON "payload"."catalog_taxonomy" ("external_key");
  CREATE INDEX "catalog_taxonomy_kind_idx" ON "payload"."catalog_taxonomy" ("kind");
  CREATE INDEX "catalog_taxonomy_source_id_idx" ON "payload"."catalog_taxonomy" ("source_id");
  CREATE INDEX "catalog_taxonomy_updated_at_idx" ON "payload"."catalog_taxonomy" ("updated_at");
  CREATE INDEX "catalog_taxonomy_created_at_idx" ON "payload"."catalog_taxonomy" ("created_at");
  REVOKE ALL ON "payload"."catalog_taxonomy" FROM PUBLIC;
`;

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(catalogTaxonomySchema));
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE "payload"."catalog_taxonomy";`);
}
