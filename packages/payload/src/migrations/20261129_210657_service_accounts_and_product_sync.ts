import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "payload"."service_accounts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"api_key" varchar,
  	"api_key_last4" varchar,
  	"api_key_index" varchar
  );
  
  CREATE TABLE "payload"."service_accounts_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."products_variants" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"medusa_id" varchar
  );
  
  CREATE TABLE "payload"."_products_v_version_variants" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"medusa_id" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."product_options" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"medusa_id" varchar NOT NULL,
  	"title" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."product_options_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."option_values" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"medusa_id" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"option_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."option_values_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  ALTER TABLE "payload"."users_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."media_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."bags_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."pages_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."_pages_v_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."products_rels" ADD COLUMN "product_options_id" integer;
  ALTER TABLE "payload"."products_rels" ADD COLUMN "option_values_id" integer;
  ALTER TABLE "payload"."products_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."_products_v_rels" ADD COLUMN "product_options_id" integer;
  ALTER TABLE "payload"."_products_v_rels" ADD COLUMN "option_values_id" integer;
  ALTER TABLE "payload"."_products_v_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."materials_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."spatial_models_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "product_options_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "option_values_id" integer;
  ALTER TABLE "payload"."payload_preferences_rels" ADD COLUMN "service_accounts_id" integer;
  ALTER TABLE "payload"."service_accounts_rels" ADD CONSTRAINT "service_accounts_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."service_accounts_rels" ADD CONSTRAINT "service_accounts_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."service_accounts_rels" ADD CONSTRAINT "service_accounts_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_variants" ADD CONSTRAINT "products_variants_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_version_variants" ADD CONSTRAINT "_products_v_version_variants_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."product_options_rels" ADD CONSTRAINT "product_options_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."product_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."product_options_rels" ADD CONSTRAINT "product_options_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."product_options_rels" ADD CONSTRAINT "product_options_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."option_values" ADD CONSTRAINT "option_values_option_id_product_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "payload"."product_options"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."option_values_rels" ADD CONSTRAINT "option_values_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."option_values"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."option_values_rels" ADD CONSTRAINT "option_values_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."option_values_rels" ADD CONSTRAINT "option_values_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "service_accounts_updated_at_idx" ON "payload"."service_accounts" USING btree ("updated_at");
  CREATE INDEX "service_accounts_created_at_idx" ON "payload"."service_accounts" USING btree ("created_at");
  CREATE INDEX "service_accounts_rels_order_idx" ON "payload"."service_accounts_rels" USING btree ("order");
  CREATE INDEX "service_accounts_rels_parent_idx" ON "payload"."service_accounts_rels" USING btree ("parent_id");
  CREATE INDEX "service_accounts_rels_path_idx" ON "payload"."service_accounts_rels" USING btree ("path");
  CREATE INDEX "service_accounts_rels_users_id_idx" ON "payload"."service_accounts_rels" USING btree ("users_id");
  CREATE INDEX "service_accounts_rels_service_accounts_id_idx" ON "payload"."service_accounts_rels" USING btree ("service_accounts_id");
  CREATE INDEX "products_variants_order_idx" ON "payload"."products_variants" USING btree ("_order");
  CREATE INDEX "products_variants_parent_id_idx" ON "payload"."products_variants" USING btree ("_parent_id");
  CREATE INDEX "products_variants_medusa_id_idx" ON "payload"."products_variants" USING btree ("medusa_id");
  CREATE INDEX "_products_v_version_variants_order_idx" ON "payload"."_products_v_version_variants" USING btree ("_order");
  CREATE INDEX "_products_v_version_variants_parent_id_idx" ON "payload"."_products_v_version_variants" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_variants_medusa_id_idx" ON "payload"."_products_v_version_variants" USING btree ("medusa_id");
  CREATE UNIQUE INDEX "product_options_medusa_id_idx" ON "payload"."product_options" USING btree ("medusa_id");
  CREATE INDEX "product_options_updated_at_idx" ON "payload"."product_options" USING btree ("updated_at");
  CREATE INDEX "product_options_created_at_idx" ON "payload"."product_options" USING btree ("created_at");
  CREATE INDEX "product_options_rels_order_idx" ON "payload"."product_options_rels" USING btree ("order");
  CREATE INDEX "product_options_rels_parent_idx" ON "payload"."product_options_rels" USING btree ("parent_id");
  CREATE INDEX "product_options_rels_path_idx" ON "payload"."product_options_rels" USING btree ("path");
  CREATE INDEX "product_options_rels_users_id_idx" ON "payload"."product_options_rels" USING btree ("users_id");
  CREATE INDEX "product_options_rels_service_accounts_id_idx" ON "payload"."product_options_rels" USING btree ("service_accounts_id");
  CREATE UNIQUE INDEX "option_values_medusa_id_idx" ON "payload"."option_values" USING btree ("medusa_id");
  CREATE INDEX "option_values_option_idx" ON "payload"."option_values" USING btree ("option_id");
  CREATE INDEX "option_values_updated_at_idx" ON "payload"."option_values" USING btree ("updated_at");
  CREATE INDEX "option_values_created_at_idx" ON "payload"."option_values" USING btree ("created_at");
  CREATE INDEX "option_values_rels_order_idx" ON "payload"."option_values_rels" USING btree ("order");
  CREATE INDEX "option_values_rels_parent_idx" ON "payload"."option_values_rels" USING btree ("parent_id");
  CREATE INDEX "option_values_rels_path_idx" ON "payload"."option_values_rels" USING btree ("path");
  CREATE INDEX "option_values_rels_users_id_idx" ON "payload"."option_values_rels" USING btree ("users_id");
  CREATE INDEX "option_values_rels_service_accounts_id_idx" ON "payload"."option_values_rels" USING btree ("service_accounts_id");
  ALTER TABLE "payload"."users_rels" ADD CONSTRAINT "users_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."media_rels" ADD CONSTRAINT "media_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."bags_rels" ADD CONSTRAINT "bags_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_rels" ADD CONSTRAINT "pages_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_rels" ADD CONSTRAINT "products_rels_product_options_fk" FOREIGN KEY ("product_options_id") REFERENCES "payload"."product_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_rels" ADD CONSTRAINT "products_rels_option_values_fk" FOREIGN KEY ("option_values_id") REFERENCES "payload"."option_values"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_rels" ADD CONSTRAINT "products_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_rels" ADD CONSTRAINT "_products_v_rels_product_options_fk" FOREIGN KEY ("product_options_id") REFERENCES "payload"."product_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_rels" ADD CONSTRAINT "_products_v_rels_option_values_fk" FOREIGN KEY ("option_values_id") REFERENCES "payload"."option_values"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_rels" ADD CONSTRAINT "_products_v_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."materials_rels" ADD CONSTRAINT "materials_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."spatial_models_rels" ADD CONSTRAINT "spatial_models_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_product_options_fk" FOREIGN KEY ("product_options_id") REFERENCES "payload"."product_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_option_values_fk" FOREIGN KEY ("option_values_id") REFERENCES "payload"."option_values"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_rels_service_accounts_id_idx" ON "payload"."users_rels" USING btree ("service_accounts_id");
  CREATE INDEX "media_rels_service_accounts_id_idx" ON "payload"."media_rels" USING btree ("service_accounts_id");
  CREATE INDEX "bags_rels_service_accounts_id_idx" ON "payload"."bags_rels" USING btree ("service_accounts_id");
  CREATE INDEX "pages_rels_service_accounts_id_idx" ON "payload"."pages_rels" USING btree ("service_accounts_id");
  CREATE INDEX "_pages_v_rels_service_accounts_id_idx" ON "payload"."_pages_v_rels" USING btree ("service_accounts_id");
  CREATE INDEX "products_rels_product_options_id_idx" ON "payload"."products_rels" USING btree ("product_options_id");
  CREATE INDEX "products_rels_option_values_id_idx" ON "payload"."products_rels" USING btree ("option_values_id");
  CREATE INDEX "products_rels_service_accounts_id_idx" ON "payload"."products_rels" USING btree ("service_accounts_id");
  CREATE INDEX "_products_v_rels_product_options_id_idx" ON "payload"."_products_v_rels" USING btree ("product_options_id");
  CREATE INDEX "_products_v_rels_option_values_id_idx" ON "payload"."_products_v_rels" USING btree ("option_values_id");
  CREATE INDEX "_products_v_rels_service_accounts_id_idx" ON "payload"."_products_v_rels" USING btree ("service_accounts_id");
  CREATE INDEX "materials_rels_service_accounts_id_idx" ON "payload"."materials_rels" USING btree ("service_accounts_id");
  CREATE INDEX "spatial_models_rels_service_accounts_id_idx" ON "payload"."spatial_models_rels" USING btree ("service_accounts_id");
  CREATE INDEX "payload_locked_documents_rels_service_accounts_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("service_accounts_id");
  CREATE INDEX "payload_locked_documents_rels_product_options_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("product_options_id");
  CREATE INDEX "payload_locked_documents_rels_option_values_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("option_values_id");
  CREATE INDEX "payload_preferences_rels_service_accounts_id_idx" ON "payload"."payload_preferences_rels" USING btree ("service_accounts_id");`)
}

// Written by hand: the generated down() dropped the new tables with CASCADE
// and then dropped constraints that CASCADE had already removed
// (src/__tests__/migration-sql.test.ts). Dropping a column drops its foreign
// key with it, so the columns go first and the tables last.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload"."users_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."media_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."bags_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."pages_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."_pages_v_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."products_rels" DROP COLUMN IF EXISTS "product_options_id";
  ALTER TABLE "payload"."products_rels" DROP COLUMN IF EXISTS "option_values_id";
  ALTER TABLE "payload"."products_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."_products_v_rels" DROP COLUMN IF EXISTS "product_options_id";
  ALTER TABLE "payload"."_products_v_rels" DROP COLUMN IF EXISTS "option_values_id";
  ALTER TABLE "payload"."_products_v_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."materials_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."spatial_models_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "product_options_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN IF EXISTS "option_values_id";
  ALTER TABLE "payload"."payload_preferences_rels" DROP COLUMN IF EXISTS "service_accounts_id";
  DROP TABLE IF EXISTS "payload"."service_accounts" CASCADE;
  DROP TABLE IF EXISTS "payload"."service_accounts_rels" CASCADE;
  DROP TABLE IF EXISTS "payload"."products_variants" CASCADE;
  DROP TABLE IF EXISTS "payload"."_products_v_version_variants" CASCADE;
  DROP TABLE IF EXISTS "payload"."product_options" CASCADE;
  DROP TABLE IF EXISTS "payload"."product_options_rels" CASCADE;
  DROP TABLE IF EXISTS "payload"."option_values" CASCADE;
  DROP TABLE IF EXISTS "payload"."option_values_rels" CASCADE;
  `)
}
