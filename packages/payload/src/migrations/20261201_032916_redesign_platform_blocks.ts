// Redesign, platform lane (docs/evidence/REDESIGN/DECISIONS-platform.md P5,
// P6): the material rail block on pages (with its materials relationship in
// pages_rels) and the B3 bento on products, each with its version tables.
// Generated with `payload migrate:create` against the W9 snapshot; additive
// only, so builds from older commits keep working on a migrated database.
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_products_blocks_bento_modules_size" AS ENUM('7x2', '8x2', '6x2', '4x2', '12x1', '8x1', '6x1', '5x1', '4x1', '3x1');
  CREATE TYPE "payload"."enum_products_blocks_bento_register" AS ENUM('B3');
  CREATE TYPE "payload"."enum__products_v_blocks_bento_modules_size" AS ENUM('7x2', '8x2', '6x2', '4x2', '12x1', '8x1', '6x1', '5x1', '4x1', '3x1');
  CREATE TYPE "payload"."enum__products_v_blocks_bento_register" AS ENUM('B3');
  CREATE TABLE "payload"."pages_blocks_material_rail" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_material_rail" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."products_blocks_bento_modules" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"module_id" varchar,
  	"size" "payload"."enum_products_blocks_bento_modules_size",
  	"dominant" boolean DEFAULT false,
  	"title" varchar,
  	"body" varchar,
  	"image_id" integer,
  	"action_label" varchar,
  	"action_href" varchar
  );
  
  CREATE TABLE "payload"."products_blocks_bento" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"register" "payload"."enum_products_blocks_bento_register" DEFAULT 'B3',
  	"heading" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_products_v_blocks_bento_modules" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"module_id" varchar,
  	"size" "payload"."enum__products_v_blocks_bento_modules_size",
  	"dominant" boolean DEFAULT false,
  	"title" varchar,
  	"body" varchar,
  	"image_id" integer,
  	"action_label" varchar,
  	"action_href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_products_v_blocks_bento" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"register" "payload"."enum__products_v_blocks_bento_register" DEFAULT 'B3',
  	"heading" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  ALTER TABLE "payload"."pages_rels" ADD COLUMN "materials_id" integer;
  ALTER TABLE "payload"."_pages_v_rels" ADD COLUMN "materials_id" integer;
  ALTER TABLE "payload"."pages_blocks_material_rail" ADD CONSTRAINT "pages_blocks_material_rail_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_material_rail" ADD CONSTRAINT "_pages_v_blocks_material_rail_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_blocks_bento_modules" ADD CONSTRAINT "products_blocks_bento_modules_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."products_blocks_bento_modules" ADD CONSTRAINT "products_blocks_bento_modules_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."products_blocks_bento"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_blocks_bento" ADD CONSTRAINT "products_blocks_bento_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" ADD CONSTRAINT "_products_v_blocks_bento_modules_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" ADD CONSTRAINT "_products_v_blocks_bento_modules_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_products_v_blocks_bento"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_bento" ADD CONSTRAINT "_products_v_blocks_bento_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_material_rail_order_idx" ON "payload"."pages_blocks_material_rail" USING btree ("_order");
  CREATE INDEX "pages_blocks_material_rail_parent_id_idx" ON "payload"."pages_blocks_material_rail" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_material_rail_path_idx" ON "payload"."pages_blocks_material_rail" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_material_rail_order_idx" ON "payload"."_pages_v_blocks_material_rail" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_material_rail_parent_id_idx" ON "payload"."_pages_v_blocks_material_rail" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_material_rail_path_idx" ON "payload"."_pages_v_blocks_material_rail" USING btree ("_path");
  CREATE INDEX "products_blocks_bento_modules_order_idx" ON "payload"."products_blocks_bento_modules" USING btree ("_order");
  CREATE INDEX "products_blocks_bento_modules_parent_id_idx" ON "payload"."products_blocks_bento_modules" USING btree ("_parent_id");
  CREATE INDEX "products_blocks_bento_modules_image_idx" ON "payload"."products_blocks_bento_modules" USING btree ("image_id");
  CREATE INDEX "products_blocks_bento_order_idx" ON "payload"."products_blocks_bento" USING btree ("_order");
  CREATE INDEX "products_blocks_bento_parent_id_idx" ON "payload"."products_blocks_bento" USING btree ("_parent_id");
  CREATE INDEX "products_blocks_bento_path_idx" ON "payload"."products_blocks_bento" USING btree ("_path");
  CREATE INDEX "_products_v_blocks_bento_modules_order_idx" ON "payload"."_products_v_blocks_bento_modules" USING btree ("_order");
  CREATE INDEX "_products_v_blocks_bento_modules_parent_id_idx" ON "payload"."_products_v_blocks_bento_modules" USING btree ("_parent_id");
  CREATE INDEX "_products_v_blocks_bento_modules_image_idx" ON "payload"."_products_v_blocks_bento_modules" USING btree ("image_id");
  CREATE INDEX "_products_v_blocks_bento_order_idx" ON "payload"."_products_v_blocks_bento" USING btree ("_order");
  CREATE INDEX "_products_v_blocks_bento_parent_id_idx" ON "payload"."_products_v_blocks_bento" USING btree ("_parent_id");
  CREATE INDEX "_products_v_blocks_bento_path_idx" ON "payload"."_products_v_blocks_bento" USING btree ("_path");
  ALTER TABLE "payload"."pages_rels" ADD CONSTRAINT "pages_rels_materials_fk" FOREIGN KEY ("materials_id") REFERENCES "payload"."materials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_materials_fk" FOREIGN KEY ("materials_id") REFERENCES "payload"."materials"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_rels_materials_id_idx" ON "payload"."pages_rels" USING btree ("materials_id");
  CREATE INDEX "_pages_v_rels_materials_id_idx" ON "payload"."_pages_v_rels" USING btree ("materials_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."pages_blocks_material_rail" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_pages_v_blocks_material_rail" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."products_blocks_bento_modules" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."products_blocks_bento" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_products_v_blocks_bento" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "payload"."pages_blocks_material_rail" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_material_rail" CASCADE;
  DROP TABLE "payload"."products_blocks_bento_modules" CASCADE;
  DROP TABLE "payload"."products_blocks_bento" CASCADE;
  DROP TABLE "payload"."_products_v_blocks_bento_modules" CASCADE;
  DROP TABLE "payload"."_products_v_blocks_bento" CASCADE;
  -- Dropping the column drops its foreign key and index with it.
  ALTER TABLE "payload"."pages_rels" DROP COLUMN "materials_id";
  ALTER TABLE "payload"."_pages_v_rels" DROP COLUMN "materials_id";
  DROP TYPE "payload"."enum_products_blocks_bento_modules_size";
  DROP TYPE "payload"."enum_products_blocks_bento_register";
  DROP TYPE "payload"."enum__products_v_blocks_bento_modules_size";
  DROP TYPE "payload"."enum__products_v_blocks_bento_register";`)
}
