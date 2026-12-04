// #107 transactional scheduling: a revision on each consultation slot (the
// expected-revision check for moves and calendar drags), the recurring-offer
// id, and the scheduling-events outbox the messaging lane reads. Generated
// with `payload migrate:create` against Postgres 16 migrated to the previous
// migration; down() drops the locked-documents constraint before the CASCADE
// that would otherwise remove it first (src/__tests__/migration-sql.test.ts).
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_scheduling_events_type" AS ENUM('appointment.booked', 'appointment.moved', 'appointment.cancelled', 'appointment.reopened');
  CREATE TYPE "payload"."enum_scheduling_events_actor" AS ENUM('customer', 'staff', 'admin', 'system');
  CREATE TABLE "payload"."scheduling_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"occurrence_key" varchar NOT NULL,
  	"type" "payload"."enum_scheduling_events_type" NOT NULL,
  	"slot_id" integer,
  	"revision" numeric NOT NULL,
  	"from_slot_id" integer,
  	"previous_starts_at" timestamp(3) with time zone,
  	"customer_id" integer,
  	"staff_id" integer,
  	"starts_at" timestamp(3) with time zone NOT NULL,
  	"ends_at" timestamp(3) with time zone NOT NULL,
  	"actor" "payload"."enum_scheduling_events_actor" NOT NULL,
  	"dispatched_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."scheduling_events_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  ALTER TABLE "payload"."consultation_slots" ADD COLUMN "revision" numeric DEFAULT 0 NOT NULL;
  ALTER TABLE "payload"."consultation_slots" ADD COLUMN "series_id" varchar;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "scheduling_events_id" integer;
  ALTER TABLE "payload"."scheduling_events" ADD CONSTRAINT "scheduling_events_slot_id_consultation_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "payload"."consultation_slots"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."scheduling_events" ADD CONSTRAINT "scheduling_events_from_slot_id_consultation_slots_id_fk" FOREIGN KEY ("from_slot_id") REFERENCES "payload"."consultation_slots"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."scheduling_events" ADD CONSTRAINT "scheduling_events_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."scheduling_events" ADD CONSTRAINT "scheduling_events_staff_id_users_id_fk" FOREIGN KEY ("staff_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."scheduling_events_rels" ADD CONSTRAINT "scheduling_events_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."scheduling_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."scheduling_events_rels" ADD CONSTRAINT "scheduling_events_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."scheduling_events_rels" ADD CONSTRAINT "scheduling_events_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "scheduling_events_occurrence_key_idx" ON "payload"."scheduling_events" USING btree ("occurrence_key");
  CREATE INDEX "scheduling_events_type_idx" ON "payload"."scheduling_events" USING btree ("type");
  CREATE INDEX "scheduling_events_slot_idx" ON "payload"."scheduling_events" USING btree ("slot_id");
  CREATE INDEX "scheduling_events_from_slot_idx" ON "payload"."scheduling_events" USING btree ("from_slot_id");
  CREATE INDEX "scheduling_events_customer_idx" ON "payload"."scheduling_events" USING btree ("customer_id");
  CREATE INDEX "scheduling_events_staff_idx" ON "payload"."scheduling_events" USING btree ("staff_id");
  CREATE INDEX "scheduling_events_dispatched_at_idx" ON "payload"."scheduling_events" USING btree ("dispatched_at");
  CREATE INDEX "scheduling_events_updated_at_idx" ON "payload"."scheduling_events" USING btree ("updated_at");
  CREATE INDEX "scheduling_events_created_at_idx" ON "payload"."scheduling_events" USING btree ("created_at");
  CREATE INDEX "scheduling_events_rels_order_idx" ON "payload"."scheduling_events_rels" USING btree ("order");
  CREATE INDEX "scheduling_events_rels_parent_idx" ON "payload"."scheduling_events_rels" USING btree ("parent_id");
  CREATE INDEX "scheduling_events_rels_path_idx" ON "payload"."scheduling_events_rels" USING btree ("path");
  CREATE INDEX "scheduling_events_rels_users_id_idx" ON "payload"."scheduling_events_rels" USING btree ("users_id");
  CREATE INDEX "scheduling_events_rels_service_accounts_id_idx" ON "payload"."scheduling_events_rels" USING btree ("service_accounts_id");
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_scheduling_events_fk" FOREIGN KEY ("scheduling_events_id") REFERENCES "payload"."scheduling_events"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "consultation_slots_series_id_idx" ON "payload"."consultation_slots" USING btree ("series_id");
  CREATE INDEX "payload_locked_documents_rels_scheduling_events_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("scheduling_events_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_scheduling_events_fk";
  ALTER TABLE "payload"."scheduling_events" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."scheduling_events_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "payload"."scheduling_events" CASCADE;
  DROP TABLE "payload"."scheduling_events_rels" CASCADE;
  DROP INDEX "payload"."consultation_slots_series_id_idx";
  DROP INDEX "payload"."payload_locked_documents_rels_scheduling_events_id_idx";
  ALTER TABLE "payload"."consultation_slots" DROP COLUMN "revision";
  ALTER TABLE "payload"."consultation_slots" DROP COLUMN "series_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "scheduling_events_id";
  DROP TYPE "payload"."enum_scheduling_events_type";
  DROP TYPE "payload"."enum_scheduling_events_actor";`)
}
