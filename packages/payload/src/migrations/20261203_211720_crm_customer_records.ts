// PR #125, the CRM on the existing users collection: a customer's advisor,
// segments, communication choices and coarse location, and the
// customer-notes collection. Generated with `payload migrate:create`.
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_users_segments" AS ENUM('trade', 'vip', 'design-client', 'first-purchase', 'lapsed');
  CREATE TYPE "payload"."enum_customer_notes_kind" AS ENUM('note', 'call', 'email', 'visit');
  CREATE TABLE "payload"."users_segments" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "payload"."enum_users_segments",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "payload"."customer_notes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"customer_id" integer NOT NULL,
  	"author_id" integer,
  	"kind" "payload"."enum_customer_notes_kind" DEFAULT 'note' NOT NULL,
  	"body" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."customer_notes_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  ALTER TABLE "payload"."users" ADD COLUMN "advisor_id" integer;
  ALTER TABLE "payload"."users" ADD COLUMN "communication_email" boolean DEFAULT false;
  ALTER TABLE "payload"."users" ADD COLUMN "communication_sms" boolean DEFAULT false;
  ALTER TABLE "payload"."users" ADD COLUMN "communication_push" boolean DEFAULT false;
  ALTER TABLE "payload"."users" ADD COLUMN "communication_consent_updated_at" timestamp(3) with time zone;
  ALTER TABLE "payload"."users" ADD COLUMN "location_city" varchar;
  ALTER TABLE "payload"."users" ADD COLUMN "location_region" varchar;
  ALTER TABLE "payload"."users" ADD COLUMN "location_country" varchar;
  ALTER TABLE "payload"."users" ADD COLUMN "location_time_zone" varchar;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "customer_notes_id" integer;
  ALTER TABLE "payload"."users_segments" ADD CONSTRAINT "users_segments_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."customer_notes" ADD CONSTRAINT "customer_notes_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."customer_notes" ADD CONSTRAINT "customer_notes_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."customer_notes_rels" ADD CONSTRAINT "customer_notes_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."customer_notes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."customer_notes_rels" ADD CONSTRAINT "customer_notes_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."customer_notes_rels" ADD CONSTRAINT "customer_notes_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_segments_order_idx" ON "payload"."users_segments" USING btree ("order");
  CREATE INDEX "users_segments_parent_idx" ON "payload"."users_segments" USING btree ("parent_id");
  CREATE INDEX "customer_notes_customer_idx" ON "payload"."customer_notes" USING btree ("customer_id");
  CREATE INDEX "customer_notes_author_idx" ON "payload"."customer_notes" USING btree ("author_id");
  CREATE INDEX "customer_notes_updated_at_idx" ON "payload"."customer_notes" USING btree ("updated_at");
  CREATE INDEX "customer_notes_created_at_idx" ON "payload"."customer_notes" USING btree ("created_at");
  CREATE INDEX "customer_notes_rels_order_idx" ON "payload"."customer_notes_rels" USING btree ("order");
  CREATE INDEX "customer_notes_rels_parent_idx" ON "payload"."customer_notes_rels" USING btree ("parent_id");
  CREATE INDEX "customer_notes_rels_path_idx" ON "payload"."customer_notes_rels" USING btree ("path");
  CREATE INDEX "customer_notes_rels_users_id_idx" ON "payload"."customer_notes_rels" USING btree ("users_id");
  CREATE INDEX "customer_notes_rels_service_accounts_id_idx" ON "payload"."customer_notes_rels" USING btree ("service_accounts_id");
  ALTER TABLE "payload"."users" ADD CONSTRAINT "users_advisor_id_users_id_fk" FOREIGN KEY ("advisor_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_customer_notes_fk" FOREIGN KEY ("customer_notes_id") REFERENCES "payload"."customer_notes"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_advisor_idx" ON "payload"."users" USING btree ("advisor_id");
  CREATE INDEX "payload_locked_documents_rels_customer_notes_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("customer_notes_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Constraints and indexes on surviving tables go before the CASCADE drops.
  await db.execute(sql`
  ALTER TABLE "payload"."users" DROP CONSTRAINT "users_advisor_id_users_id_fk";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_customer_notes_fk";
  DROP INDEX "payload"."users_advisor_idx";
  DROP INDEX "payload"."payload_locked_documents_rels_customer_notes_id_idx";
  ALTER TABLE "payload"."users_segments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."customer_notes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."customer_notes_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "payload"."users_segments" CASCADE;
  DROP TABLE "payload"."customer_notes" CASCADE;
  DROP TABLE "payload"."customer_notes_rels" CASCADE;
  ALTER TABLE "payload"."users" DROP COLUMN "advisor_id";
  ALTER TABLE "payload"."users" DROP COLUMN "communication_email";
  ALTER TABLE "payload"."users" DROP COLUMN "communication_sms";
  ALTER TABLE "payload"."users" DROP COLUMN "communication_push";
  ALTER TABLE "payload"."users" DROP COLUMN "communication_consent_updated_at";
  ALTER TABLE "payload"."users" DROP COLUMN "location_city";
  ALTER TABLE "payload"."users" DROP COLUMN "location_region";
  ALTER TABLE "payload"."users" DROP COLUMN "location_country";
  ALTER TABLE "payload"."users" DROP COLUMN "location_time_zone";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "customer_notes_id";
  DROP TYPE "payload"."enum_users_segments";
  DROP TYPE "payload"."enum_customer_notes_kind";`)
}
