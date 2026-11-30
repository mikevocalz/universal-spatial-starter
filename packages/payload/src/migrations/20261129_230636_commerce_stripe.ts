import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_webhook_events_provider" AS ENUM('stripe', 'revenuecat');
  CREATE TYPE "payload"."enum_webhook_events_environment" AS ENUM('test', 'live', 'sandbox', 'production');
  CREATE TYPE "payload"."enum_webhook_events_status" AS ENUM('received', 'processed', 'skipped', 'failed');
  CREATE TYPE "payload"."enum_audit_logs_actor_type" AS ENUM('user', 'system', 'webhook');
  CREATE TABLE "payload"."webhook_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"provider" "payload"."enum_webhook_events_provider" NOT NULL,
  	"event_id" varchar NOT NULL,
  	"type" varchar NOT NULL,
  	"environment" "payload"."enum_webhook_events_environment" NOT NULL,
  	"status" "payload"."enum_webhook_events_status" NOT NULL,
  	"attempts" numeric DEFAULT 0 NOT NULL,
  	"occurred_at" timestamp(3) with time zone,
  	"received_at" timestamp(3) with time zone NOT NULL,
  	"processed_at" timestamp(3) with time zone,
  	"last_error" varchar,
  	"payload_hash" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."webhook_events_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."audit_logs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"actor_id" integer,
  	"actor_type" "payload"."enum_audit_logs_actor_type" NOT NULL,
  	"action" varchar NOT NULL,
  	"subject_type" varchar NOT NULL,
  	"subject_id" varchar NOT NULL,
  	"before" jsonb,
  	"after" jsonb,
  	"request_id" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."audit_logs_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  ALTER TABLE "payload"."users" ADD COLUMN "stripe_customer_id" varchar;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "webhook_events_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "audit_logs_id" integer;
  ALTER TABLE "payload"."webhook_events_rels" ADD CONSTRAINT "webhook_events_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."webhook_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."webhook_events_rels" ADD CONSTRAINT "webhook_events_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."webhook_events_rels" ADD CONSTRAINT "webhook_events_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."audit_logs" ADD CONSTRAINT "audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."audit_logs_rels" ADD CONSTRAINT "audit_logs_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."audit_logs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."audit_logs_rels" ADD CONSTRAINT "audit_logs_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."audit_logs_rels" ADD CONSTRAINT "audit_logs_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "webhook_events_provider_idx" ON "payload"."webhook_events" USING btree ("provider");
  CREATE INDEX "webhook_events_type_idx" ON "payload"."webhook_events" USING btree ("type");
  CREATE INDEX "webhook_events_status_idx" ON "payload"."webhook_events" USING btree ("status");
  CREATE INDEX "webhook_events_received_at_idx" ON "payload"."webhook_events" USING btree ("received_at");
  CREATE INDEX "webhook_events_updated_at_idx" ON "payload"."webhook_events" USING btree ("updated_at");
  CREATE INDEX "webhook_events_created_at_idx" ON "payload"."webhook_events" USING btree ("created_at");
  CREATE UNIQUE INDEX "provider_eventId_idx" ON "payload"."webhook_events" USING btree ("provider","event_id");
  CREATE INDEX "webhook_events_rels_order_idx" ON "payload"."webhook_events_rels" USING btree ("order");
  CREATE INDEX "webhook_events_rels_parent_idx" ON "payload"."webhook_events_rels" USING btree ("parent_id");
  CREATE INDEX "webhook_events_rels_path_idx" ON "payload"."webhook_events_rels" USING btree ("path");
  CREATE INDEX "webhook_events_rels_users_id_idx" ON "payload"."webhook_events_rels" USING btree ("users_id");
  CREATE INDEX "webhook_events_rels_service_accounts_id_idx" ON "payload"."webhook_events_rels" USING btree ("service_accounts_id");
  CREATE INDEX "audit_logs_actor_idx" ON "payload"."audit_logs" USING btree ("actor_id");
  CREATE INDEX "audit_logs_action_idx" ON "payload"."audit_logs" USING btree ("action");
  CREATE INDEX "audit_logs_subject_id_idx" ON "payload"."audit_logs" USING btree ("subject_id");
  CREATE INDEX "audit_logs_updated_at_idx" ON "payload"."audit_logs" USING btree ("updated_at");
  CREATE INDEX "audit_logs_created_at_idx" ON "payload"."audit_logs" USING btree ("created_at");
  CREATE INDEX "audit_logs_rels_order_idx" ON "payload"."audit_logs_rels" USING btree ("order");
  CREATE INDEX "audit_logs_rels_parent_idx" ON "payload"."audit_logs_rels" USING btree ("parent_id");
  CREATE INDEX "audit_logs_rels_path_idx" ON "payload"."audit_logs_rels" USING btree ("path");
  CREATE INDEX "audit_logs_rels_users_id_idx" ON "payload"."audit_logs_rels" USING btree ("users_id");
  CREATE INDEX "audit_logs_rels_service_accounts_id_idx" ON "payload"."audit_logs_rels" USING btree ("service_accounts_id");
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_webhook_events_fk" FOREIGN KEY ("webhook_events_id") REFERENCES "payload"."webhook_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_audit_logs_fk" FOREIGN KEY ("audit_logs_id") REFERENCES "payload"."audit_logs"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "users_stripe_customer_id_idx" ON "payload"."users" USING btree ("stripe_customer_id");
  CREATE INDEX "payload_locked_documents_rels_webhook_events_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("webhook_events_id");
  CREATE INDEX "payload_locked_documents_rels_audit_logs_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("audit_logs_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Reordered by hand from the generated down(): the locked-documents
  // foreign keys go before the tables they point at, because DROP TABLE
  // ... CASCADE would remove them first and the later DROP CONSTRAINT would
  // fail (src/__tests__/migration-sql.test.ts).
  await db.execute(sql`
   ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_webhook_events_fk";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_audit_logs_fk";
  DROP INDEX IF EXISTS "payload"."payload_locked_documents_rels_webhook_events_id_idx";
  DROP INDEX IF EXISTS "payload"."payload_locked_documents_rels_audit_logs_id_idx";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "webhook_events_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "audit_logs_id";
  DROP INDEX IF EXISTS "payload"."users_stripe_customer_id_idx";
  ALTER TABLE "payload"."users" DROP COLUMN IF EXISTS "stripe_customer_id";
  DROP TABLE "payload"."webhook_events_rels" CASCADE;
  DROP TABLE "payload"."webhook_events" CASCADE;
  DROP TABLE "payload"."audit_logs_rels" CASCADE;
  DROP TABLE "payload"."audit_logs" CASCADE;
  DROP TYPE "payload"."enum_webhook_events_provider";
  DROP TYPE "payload"."enum_webhook_events_environment";
  DROP TYPE "payload"."enum_webhook_events_status";
  DROP TYPE "payload"."enum_audit_logs_actor_type";`)
}
