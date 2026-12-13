import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'
import { PLAN_SEEDS } from '../entitlements/plans.ts'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_membership_plans_entitlement_id" AS ENUM('studio_plus');
  CREATE TYPE "payload"."enum_membership_plans_billing_period" AS ENUM('annual');
  CREATE TYPE "payload"."enum_subscription_projections_entitlement_id" AS ENUM('studio_plus');
  CREATE TYPE "payload"."enum_subscription_projections_environment" AS ENUM('sandbox', 'production');
  CREATE TYPE "payload"."enum_subscription_projections_state" AS ENUM('active', 'grace_period', 'billing_issue', 'cancelled_active_until', 'expired', 'none');
  CREATE TYPE "payload"."enum_subscription_projections_store" AS ENUM('app_store', 'play_store', 'rc_billing', 'stripe', 'promotional');
  CREATE TYPE "payload"."enum_entitlements_entitlement_id" AS ENUM('studio_plus');
  CREATE TYPE "payload"."enum_entitlements_source" AS ENUM('revenuecat', 'admin');
  CREATE TYPE "payload"."enum_analytics_consent_updated_via" AS ENUM('web', 'ios', 'android');
  CREATE TABLE "payload"."room_projects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"owner_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."room_projects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."membership_plans_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"feature" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."membership_plans" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"entitlement_id" "payload"."enum_membership_plans_entitlement_id" NOT NULL,
  	"offering_id" varchar NOT NULL,
  	"package_id" varchar NOT NULL,
  	"apple_product_id" varchar NOT NULL,
  	"google_product_id" varchar NOT NULL,
  	"billing_period" "payload"."enum_membership_plans_billing_period" DEFAULT 'annual' NOT NULL,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."membership_plans_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."subscription_projections" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"entitlement_id" "payload"."enum_subscription_projections_entitlement_id" NOT NULL,
  	"environment" "payload"."enum_subscription_projections_environment" NOT NULL,
  	"state" "payload"."enum_subscription_projections_state" NOT NULL,
  	"store" "payload"."enum_subscription_projections_store",
  	"product_id" varchar,
  	"period_ends_at" timestamp(3) with time zone,
  	"grace_period_ends_at" timestamp(3) with time zone,
  	"will_renew" boolean DEFAULT false,
  	"billing_issue_detected_at" timestamp(3) with time zone,
  	"last_rc_event_id" varchar,
  	"last_rc_event_at" timestamp(3) with time zone,
  	"synced_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."subscription_projections_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."entitlements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"entitlement_id" "payload"."enum_entitlements_entitlement_id" NOT NULL,
  	"active" boolean DEFAULT false NOT NULL,
  	"expires_at" timestamp(3) with time zone,
  	"source" "payload"."enum_entitlements_source" DEFAULT 'revenuecat' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."entitlements_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."analytics_consent" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"analytics" boolean DEFAULT false NOT NULL,
  	"crash_reports" boolean DEFAULT false NOT NULL,
  	"policy_version" varchar,
  	"updated_via" "payload"."enum_analytics_consent_updated_via",
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."analytics_consent_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  ALTER TABLE "payload"."webhook_events" ADD COLUMN "subject" varchar;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "room_projects_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "membership_plans_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "subscription_projections_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "entitlements_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "analytics_consent_id" integer;
  ALTER TABLE "payload"."room_projects" ADD CONSTRAINT "room_projects_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."room_projects_rels" ADD CONSTRAINT "room_projects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."room_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."room_projects_rels" ADD CONSTRAINT "room_projects_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."room_projects_rels" ADD CONSTRAINT "room_projects_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."membership_plans_features" ADD CONSTRAINT "membership_plans_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."membership_plans_rels" ADD CONSTRAINT "membership_plans_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."membership_plans_rels" ADD CONSTRAINT "membership_plans_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."membership_plans_rels" ADD CONSTRAINT "membership_plans_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."subscription_projections" ADD CONSTRAINT "subscription_projections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."subscription_projections_rels" ADD CONSTRAINT "subscription_projections_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."subscription_projections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."subscription_projections_rels" ADD CONSTRAINT "subscription_projections_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."subscription_projections_rels" ADD CONSTRAINT "subscription_projections_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."entitlements" ADD CONSTRAINT "entitlements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."entitlements_rels" ADD CONSTRAINT "entitlements_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."entitlements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."entitlements_rels" ADD CONSTRAINT "entitlements_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."entitlements_rels" ADD CONSTRAINT "entitlements_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."analytics_consent" ADD CONSTRAINT "analytics_consent_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."analytics_consent_rels" ADD CONSTRAINT "analytics_consent_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."analytics_consent"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."analytics_consent_rels" ADD CONSTRAINT "analytics_consent_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."analytics_consent_rels" ADD CONSTRAINT "analytics_consent_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "room_projects_owner_idx" ON "payload"."room_projects" USING btree ("owner_id");
  CREATE INDEX "room_projects_updated_at_idx" ON "payload"."room_projects" USING btree ("updated_at");
  CREATE INDEX "room_projects_created_at_idx" ON "payload"."room_projects" USING btree ("created_at");
  CREATE INDEX "room_projects_rels_order_idx" ON "payload"."room_projects_rels" USING btree ("order");
  CREATE INDEX "room_projects_rels_parent_idx" ON "payload"."room_projects_rels" USING btree ("parent_id");
  CREATE INDEX "room_projects_rels_path_idx" ON "payload"."room_projects_rels" USING btree ("path");
  CREATE INDEX "room_projects_rels_users_id_idx" ON "payload"."room_projects_rels" USING btree ("users_id");
  CREATE INDEX "room_projects_rels_service_accounts_id_idx" ON "payload"."room_projects_rels" USING btree ("service_accounts_id");
  CREATE INDEX "membership_plans_features_order_idx" ON "payload"."membership_plans_features" USING btree ("_order");
  CREATE INDEX "membership_plans_features_parent_id_idx" ON "payload"."membership_plans_features" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "membership_plans_slug_idx" ON "payload"."membership_plans" USING btree ("slug");
  CREATE INDEX "membership_plans_entitlement_id_idx" ON "payload"."membership_plans" USING btree ("entitlement_id");
  CREATE INDEX "membership_plans_active_idx" ON "payload"."membership_plans" USING btree ("active");
  CREATE INDEX "membership_plans_updated_at_idx" ON "payload"."membership_plans" USING btree ("updated_at");
  CREATE INDEX "membership_plans_created_at_idx" ON "payload"."membership_plans" USING btree ("created_at");
  CREATE INDEX "membership_plans_rels_order_idx" ON "payload"."membership_plans_rels" USING btree ("order");
  CREATE INDEX "membership_plans_rels_parent_idx" ON "payload"."membership_plans_rels" USING btree ("parent_id");
  CREATE INDEX "membership_plans_rels_path_idx" ON "payload"."membership_plans_rels" USING btree ("path");
  CREATE INDEX "membership_plans_rels_users_id_idx" ON "payload"."membership_plans_rels" USING btree ("users_id");
  CREATE INDEX "membership_plans_rels_service_accounts_id_idx" ON "payload"."membership_plans_rels" USING btree ("service_accounts_id");
  CREATE INDEX "subscription_projections_user_idx" ON "payload"."subscription_projections" USING btree ("user_id");
  CREATE INDEX "subscription_projections_updated_at_idx" ON "payload"."subscription_projections" USING btree ("updated_at");
  CREATE INDEX "subscription_projections_created_at_idx" ON "payload"."subscription_projections" USING btree ("created_at");
  CREATE UNIQUE INDEX "user_entitlementId_environment_idx" ON "payload"."subscription_projections" USING btree ("user_id","entitlement_id","environment");
  CREATE INDEX "subscription_projections_rels_order_idx" ON "payload"."subscription_projections_rels" USING btree ("order");
  CREATE INDEX "subscription_projections_rels_parent_idx" ON "payload"."subscription_projections_rels" USING btree ("parent_id");
  CREATE INDEX "subscription_projections_rels_path_idx" ON "payload"."subscription_projections_rels" USING btree ("path");
  CREATE INDEX "subscription_projections_rels_users_id_idx" ON "payload"."subscription_projections_rels" USING btree ("users_id");
  CREATE INDEX "subscription_projections_rels_service_accounts_id_idx" ON "payload"."subscription_projections_rels" USING btree ("service_accounts_id");
  CREATE INDEX "entitlements_user_idx" ON "payload"."entitlements" USING btree ("user_id");
  CREATE INDEX "entitlements_updated_at_idx" ON "payload"."entitlements" USING btree ("updated_at");
  CREATE INDEX "entitlements_created_at_idx" ON "payload"."entitlements" USING btree ("created_at");
  CREATE UNIQUE INDEX "user_entitlementId_idx" ON "payload"."entitlements" USING btree ("user_id","entitlement_id");
  CREATE INDEX "entitlements_rels_order_idx" ON "payload"."entitlements_rels" USING btree ("order");
  CREATE INDEX "entitlements_rels_parent_idx" ON "payload"."entitlements_rels" USING btree ("parent_id");
  CREATE INDEX "entitlements_rels_path_idx" ON "payload"."entitlements_rels" USING btree ("path");
  CREATE INDEX "entitlements_rels_users_id_idx" ON "payload"."entitlements_rels" USING btree ("users_id");
  CREATE INDEX "entitlements_rels_service_accounts_id_idx" ON "payload"."entitlements_rels" USING btree ("service_accounts_id");
  CREATE UNIQUE INDEX "analytics_consent_user_idx" ON "payload"."analytics_consent" USING btree ("user_id");
  CREATE INDEX "analytics_consent_updated_at_idx" ON "payload"."analytics_consent" USING btree ("updated_at");
  CREATE INDEX "analytics_consent_created_at_idx" ON "payload"."analytics_consent" USING btree ("created_at");
  CREATE INDEX "analytics_consent_rels_order_idx" ON "payload"."analytics_consent_rels" USING btree ("order");
  CREATE INDEX "analytics_consent_rels_parent_idx" ON "payload"."analytics_consent_rels" USING btree ("parent_id");
  CREATE INDEX "analytics_consent_rels_path_idx" ON "payload"."analytics_consent_rels" USING btree ("path");
  CREATE INDEX "analytics_consent_rels_users_id_idx" ON "payload"."analytics_consent_rels" USING btree ("users_id");
  CREATE INDEX "analytics_consent_rels_service_accounts_id_idx" ON "payload"."analytics_consent_rels" USING btree ("service_accounts_id");
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_room_projects_fk" FOREIGN KEY ("room_projects_id") REFERENCES "payload"."room_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_membership_plans_fk" FOREIGN KEY ("membership_plans_id") REFERENCES "payload"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subscription_projections_fk" FOREIGN KEY ("subscription_projections_id") REFERENCES "payload"."subscription_projections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_entitlements_fk" FOREIGN KEY ("entitlements_id") REFERENCES "payload"."entitlements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_analytics_consent_fk" FOREIGN KEY ("analytics_consent_id") REFERENCES "payload"."analytics_consent"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "webhook_events_subject_idx" ON "payload"."webhook_events" USING btree ("subject");
  CREATE INDEX "payload_locked_documents_rels_room_projects_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("room_projects_id");
  CREATE INDEX "payload_locked_documents_rels_membership_plans_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("membership_plans_id");
  CREATE INDEX "payload_locked_documents_rels_subscription_projections_i_idx" ON "payload"."payload_locked_documents_rels" USING btree ("subscription_projections_id");
  CREATE INDEX "payload_locked_documents_rels_entitlements_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("entitlements_id");
  CREATE INDEX "payload_locked_documents_rels_analytics_consent_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("analytics_consent_id");`)

  // Seed the historical table shape. The current Payload API expects _uuid,
  // which is added later by the row ID migration. Never replace an existing plan.
  for (const plan of PLAN_SEEDS) {
    await db.execute(sql`
      WITH inserted AS (
        INSERT INTO "payload"."membership_plans"
          (slug, name, entitlement_id, offering_id, package_id, apple_product_id, google_product_id, billing_period)
        VALUES (${plan.slug}, ${plan.name}, ${plan.entitlementId}, ${plan.offeringId}, ${plan.packageId},
                ${plan.appleProductId}, ${plan.googleProductId}, ${plan.billingPeriod})
        ON CONFLICT (slug) DO NOTHING RETURNING id
      )
      INSERT INTO "payload"."membership_plans_features" (_order, _parent_id, id, feature)
      SELECT ordinal, inserted.id, left(replace(gen_random_uuid()::text, '-', ''), 24), feature
      FROM inserted CROSS JOIN jsonb_array_elements_text(${JSON.stringify(plan.features)}::jsonb)
        WITH ORDINALITY AS features(feature, ordinal)
    `)
  }
}

// Hand-ordered: the locked-documents foreign keys, indexes and columns go
// before the tables they point at, so no statement depends on a CASCADE.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_room_projects_fk";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_membership_plans_fk";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_subscription_projections_fk";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_entitlements_fk";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_analytics_consent_fk";
  DROP INDEX IF EXISTS "payload"."payload_locked_documents_rels_room_projects_id_idx";
  DROP INDEX IF EXISTS "payload"."payload_locked_documents_rels_membership_plans_id_idx";
  DROP INDEX IF EXISTS "payload"."payload_locked_documents_rels_subscription_projections_i_idx";
  DROP INDEX IF EXISTS "payload"."payload_locked_documents_rels_entitlements_id_idx";
  DROP INDEX IF EXISTS "payload"."payload_locked_documents_rels_analytics_consent_id_idx";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "room_projects_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "membership_plans_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "subscription_projections_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "entitlements_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "analytics_consent_id";
  DROP INDEX IF EXISTS "payload"."webhook_events_subject_idx";
  ALTER TABLE "payload"."webhook_events" DROP COLUMN IF EXISTS "subject";
  DROP TABLE IF EXISTS "payload"."room_projects" CASCADE;
  DROP TABLE IF EXISTS "payload"."room_projects_rels" CASCADE;
  DROP TABLE IF EXISTS "payload"."membership_plans_features" CASCADE;
  DROP TABLE IF EXISTS "payload"."membership_plans" CASCADE;
  DROP TABLE IF EXISTS "payload"."membership_plans_rels" CASCADE;
  DROP TABLE IF EXISTS "payload"."subscription_projections" CASCADE;
  DROP TABLE IF EXISTS "payload"."subscription_projections_rels" CASCADE;
  DROP TABLE IF EXISTS "payload"."entitlements" CASCADE;
  DROP TABLE IF EXISTS "payload"."entitlements_rels" CASCADE;
  DROP TABLE IF EXISTS "payload"."analytics_consent" CASCADE;
  DROP TABLE IF EXISTS "payload"."analytics_consent_rels" CASCADE;
  DROP TYPE IF EXISTS "payload"."enum_membership_plans_entitlement_id";
  DROP TYPE IF EXISTS "payload"."enum_membership_plans_billing_period";
  DROP TYPE IF EXISTS "payload"."enum_subscription_projections_entitlement_id";
  DROP TYPE IF EXISTS "payload"."enum_subscription_projections_environment";
  DROP TYPE IF EXISTS "payload"."enum_subscription_projections_state";
  DROP TYPE IF EXISTS "payload"."enum_subscription_projections_store";
  DROP TYPE IF EXISTS "payload"."enum_entitlements_entitlement_id";
  DROP TYPE IF EXISTS "payload"."enum_entitlements_source";
  DROP TYPE IF EXISTS "payload"."enum_analytics_consent_updated_via";`)
}
