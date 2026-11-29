import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "payload"."two_factors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"secret" varchar NOT NULL,
  	"backup_codes" varchar NOT NULL,
  	"user_id" integer NOT NULL,
  	"verified" boolean DEFAULT true,
  	"failed_verification_count" numeric DEFAULT 0,
  	"locked_until" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload"."users" ADD COLUMN "two_factor_enabled" boolean DEFAULT false;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "two_factors_id" integer;
  ALTER TABLE "payload"."two_factors" ADD CONSTRAINT "two_factors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "two_factors_user_idx" ON "payload"."two_factors" USING btree ("user_id");
  CREATE INDEX "two_factors_updated_at_idx" ON "payload"."two_factors" USING btree ("updated_at");
  CREATE INDEX "two_factors_created_at_idx" ON "payload"."two_factors" USING btree ("created_at");
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_two_factors_fk" FOREIGN KEY ("two_factors_id") REFERENCES "payload"."two_factors"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_two_factors_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("two_factors_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Hand-ordered: the generated DOWN dropped two_factors (CASCADE) first and
  // then failed dropping the foreign key the CASCADE had already removed.
  await db.execute(sql`
   ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_two_factors_fk";
  DROP INDEX "payload"."payload_locked_documents_rels_two_factors_id_idx";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "two_factors_id";
  DROP TABLE "payload"."two_factors";
  ALTER TABLE "payload"."users" DROP COLUMN "two_factor_enabled";`)
}
