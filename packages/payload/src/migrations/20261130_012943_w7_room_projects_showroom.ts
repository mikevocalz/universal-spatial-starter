// W7: room projects (Spaces) and curated Showroom rooms (collections/RoomProjects.ts, ShowroomRooms.ts).
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_room_projects_measured_with" AS ENUM('manual', 'ar-plane');
  CREATE TYPE "payload"."enum_showroom_rooms_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__showroom_rooms_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "payload"."room_projects_placements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"material_key" varchar NOT NULL,
  	"x_mm" numeric NOT NULL,
  	"y_mm" numeric NOT NULL,
  	"rotation_deg" numeric DEFAULT 0 NOT NULL
  );
  
  CREATE TABLE "payload"."room_projects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"owner_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"notes" varchar,
  	"width_mm" numeric NOT NULL,
  	"depth_mm" numeric NOT NULL,
  	"height_mm" numeric NOT NULL,
  	"measured_with" "payload"."enum_room_projects_measured_with" DEFAULT 'manual' NOT NULL,
  	"shared_with_designer" boolean DEFAULT false,
  	"shared_at" timestamp(3) with time zone,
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
  
  CREATE TABLE "payload"."showroom_rooms_tour" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"image_id" integer
  );
  
  CREATE TABLE "payload"."showroom_rooms" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"slug" varchar,
  	"summary" varchar,
  	"hero_id" integer,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "payload"."enum_showroom_rooms_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "payload"."showroom_rooms_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"products_id" integer,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."_showroom_rooms_v_version_tour" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"image_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_showroom_rooms_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_summary" varchar,
  	"version_hero_id" integer,
  	"version_order" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "payload"."enum__showroom_rooms_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "payload"."_showroom_rooms_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"products_id" integer,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "room_projects_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "showroom_rooms_id" integer;
  ALTER TABLE "payload"."room_projects_placements" ADD CONSTRAINT "room_projects_placements_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "payload"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."room_projects_placements" ADD CONSTRAINT "room_projects_placements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."room_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."room_projects" ADD CONSTRAINT "room_projects_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."room_projects_rels" ADD CONSTRAINT "room_projects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."room_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."room_projects_rels" ADD CONSTRAINT "room_projects_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."room_projects_rels" ADD CONSTRAINT "room_projects_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."showroom_rooms_tour" ADD CONSTRAINT "showroom_rooms_tour_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."showroom_rooms_tour" ADD CONSTRAINT "showroom_rooms_tour_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."showroom_rooms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."showroom_rooms" ADD CONSTRAINT "showroom_rooms_hero_id_media_id_fk" FOREIGN KEY ("hero_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."showroom_rooms_rels" ADD CONSTRAINT "showroom_rooms_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."showroom_rooms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."showroom_rooms_rels" ADD CONSTRAINT "showroom_rooms_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."showroom_rooms_rels" ADD CONSTRAINT "showroom_rooms_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."showroom_rooms_rels" ADD CONSTRAINT "showroom_rooms_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_showroom_rooms_v_version_tour" ADD CONSTRAINT "_showroom_rooms_v_version_tour_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_showroom_rooms_v_version_tour" ADD CONSTRAINT "_showroom_rooms_v_version_tour_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_showroom_rooms_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_showroom_rooms_v" ADD CONSTRAINT "_showroom_rooms_v_parent_id_showroom_rooms_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."showroom_rooms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_showroom_rooms_v" ADD CONSTRAINT "_showroom_rooms_v_version_hero_id_media_id_fk" FOREIGN KEY ("version_hero_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_showroom_rooms_v_rels" ADD CONSTRAINT "_showroom_rooms_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_showroom_rooms_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_showroom_rooms_v_rels" ADD CONSTRAINT "_showroom_rooms_v_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_showroom_rooms_v_rels" ADD CONSTRAINT "_showroom_rooms_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_showroom_rooms_v_rels" ADD CONSTRAINT "_showroom_rooms_v_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "room_projects_placements_order_idx" ON "payload"."room_projects_placements" USING btree ("_order");
  CREATE INDEX "room_projects_placements_parent_id_idx" ON "payload"."room_projects_placements" USING btree ("_parent_id");
  CREATE INDEX "room_projects_placements_product_idx" ON "payload"."room_projects_placements" USING btree ("product_id");
  CREATE INDEX "room_projects_owner_idx" ON "payload"."room_projects" USING btree ("owner_id");
  CREATE INDEX "room_projects_shared_with_designer_idx" ON "payload"."room_projects" USING btree ("shared_with_designer");
  CREATE INDEX "room_projects_updated_at_idx" ON "payload"."room_projects" USING btree ("updated_at");
  CREATE INDEX "room_projects_created_at_idx" ON "payload"."room_projects" USING btree ("created_at");
  CREATE INDEX "room_projects_rels_order_idx" ON "payload"."room_projects_rels" USING btree ("order");
  CREATE INDEX "room_projects_rels_parent_idx" ON "payload"."room_projects_rels" USING btree ("parent_id");
  CREATE INDEX "room_projects_rels_path_idx" ON "payload"."room_projects_rels" USING btree ("path");
  CREATE INDEX "room_projects_rels_users_id_idx" ON "payload"."room_projects_rels" USING btree ("users_id");
  CREATE INDEX "room_projects_rels_service_accounts_id_idx" ON "payload"."room_projects_rels" USING btree ("service_accounts_id");
  CREATE INDEX "showroom_rooms_tour_order_idx" ON "payload"."showroom_rooms_tour" USING btree ("_order");
  CREATE INDEX "showroom_rooms_tour_parent_id_idx" ON "payload"."showroom_rooms_tour" USING btree ("_parent_id");
  CREATE INDEX "showroom_rooms_tour_image_idx" ON "payload"."showroom_rooms_tour" USING btree ("image_id");
  CREATE UNIQUE INDEX "showroom_rooms_slug_idx" ON "payload"."showroom_rooms" USING btree ("slug");
  CREATE INDEX "showroom_rooms_hero_idx" ON "payload"."showroom_rooms" USING btree ("hero_id");
  CREATE INDEX "showroom_rooms_updated_at_idx" ON "payload"."showroom_rooms" USING btree ("updated_at");
  CREATE INDEX "showroom_rooms_created_at_idx" ON "payload"."showroom_rooms" USING btree ("created_at");
  CREATE INDEX "showroom_rooms__status_idx" ON "payload"."showroom_rooms" USING btree ("_status");
  CREATE INDEX "showroom_rooms_rels_order_idx" ON "payload"."showroom_rooms_rels" USING btree ("order");
  CREATE INDEX "showroom_rooms_rels_parent_idx" ON "payload"."showroom_rooms_rels" USING btree ("parent_id");
  CREATE INDEX "showroom_rooms_rels_path_idx" ON "payload"."showroom_rooms_rels" USING btree ("path");
  CREATE INDEX "showroom_rooms_rels_products_id_idx" ON "payload"."showroom_rooms_rels" USING btree ("products_id");
  CREATE INDEX "showroom_rooms_rels_users_id_idx" ON "payload"."showroom_rooms_rels" USING btree ("users_id");
  CREATE INDEX "showroom_rooms_rels_service_accounts_id_idx" ON "payload"."showroom_rooms_rels" USING btree ("service_accounts_id");
  CREATE INDEX "_showroom_rooms_v_version_tour_order_idx" ON "payload"."_showroom_rooms_v_version_tour" USING btree ("_order");
  CREATE INDEX "_showroom_rooms_v_version_tour_parent_id_idx" ON "payload"."_showroom_rooms_v_version_tour" USING btree ("_parent_id");
  CREATE INDEX "_showroom_rooms_v_version_tour_image_idx" ON "payload"."_showroom_rooms_v_version_tour" USING btree ("image_id");
  CREATE INDEX "_showroom_rooms_v_parent_idx" ON "payload"."_showroom_rooms_v" USING btree ("parent_id");
  CREATE INDEX "_showroom_rooms_v_version_version_slug_idx" ON "payload"."_showroom_rooms_v" USING btree ("version_slug");
  CREATE INDEX "_showroom_rooms_v_version_version_hero_idx" ON "payload"."_showroom_rooms_v" USING btree ("version_hero_id");
  CREATE INDEX "_showroom_rooms_v_version_version_updated_at_idx" ON "payload"."_showroom_rooms_v" USING btree ("version_updated_at");
  CREATE INDEX "_showroom_rooms_v_version_version_created_at_idx" ON "payload"."_showroom_rooms_v" USING btree ("version_created_at");
  CREATE INDEX "_showroom_rooms_v_version_version__status_idx" ON "payload"."_showroom_rooms_v" USING btree ("version__status");
  CREATE INDEX "_showroom_rooms_v_created_at_idx" ON "payload"."_showroom_rooms_v" USING btree ("created_at");
  CREATE INDEX "_showroom_rooms_v_updated_at_idx" ON "payload"."_showroom_rooms_v" USING btree ("updated_at");
  CREATE INDEX "_showroom_rooms_v_latest_idx" ON "payload"."_showroom_rooms_v" USING btree ("latest");
  CREATE INDEX "_showroom_rooms_v_autosave_idx" ON "payload"."_showroom_rooms_v" USING btree ("autosave");
  CREATE INDEX "_showroom_rooms_v_rels_order_idx" ON "payload"."_showroom_rooms_v_rels" USING btree ("order");
  CREATE INDEX "_showroom_rooms_v_rels_parent_idx" ON "payload"."_showroom_rooms_v_rels" USING btree ("parent_id");
  CREATE INDEX "_showroom_rooms_v_rels_path_idx" ON "payload"."_showroom_rooms_v_rels" USING btree ("path");
  CREATE INDEX "_showroom_rooms_v_rels_products_id_idx" ON "payload"."_showroom_rooms_v_rels" USING btree ("products_id");
  CREATE INDEX "_showroom_rooms_v_rels_users_id_idx" ON "payload"."_showroom_rooms_v_rels" USING btree ("users_id");
  CREATE INDEX "_showroom_rooms_v_rels_service_accounts_id_idx" ON "payload"."_showroom_rooms_v_rels" USING btree ("service_accounts_id");
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_room_projects_fk" FOREIGN KEY ("room_projects_id") REFERENCES "payload"."room_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_showroom_rooms_fk" FOREIGN KEY ("showroom_rooms_id") REFERENCES "payload"."showroom_rooms"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_room_projects_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("room_projects_id");
  CREATE INDEX "payload_locked_documents_rels_showroom_rooms_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("showroom_rooms_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."room_projects_placements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."room_projects" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."room_projects_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."showroom_rooms_tour" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."showroom_rooms" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."showroom_rooms_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_showroom_rooms_v_version_tour" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_showroom_rooms_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."_showroom_rooms_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "payload"."room_projects_placements" CASCADE;
  DROP TABLE "payload"."room_projects" CASCADE;
  DROP TABLE "payload"."room_projects_rels" CASCADE;
  DROP TABLE "payload"."showroom_rooms_tour" CASCADE;
  DROP TABLE "payload"."showroom_rooms" CASCADE;
  DROP TABLE "payload"."showroom_rooms_rels" CASCADE;
  DROP TABLE "payload"."_showroom_rooms_v_version_tour" CASCADE;
  DROP TABLE "payload"."_showroom_rooms_v" CASCADE;
  DROP TABLE "payload"."_showroom_rooms_v_rels" CASCADE;
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_room_projects_fk";
  
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_showroom_rooms_fk";
  
  DROP INDEX "payload"."payload_locked_documents_rels_room_projects_id_idx";
  DROP INDEX "payload"."payload_locked_documents_rels_showroom_rooms_id_idx";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "room_projects_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "showroom_rooms_id";
  DROP TYPE "payload"."enum_room_projects_measured_with";
  DROP TYPE "payload"."enum_showroom_rooms_status";
  DROP TYPE "payload"."enum__showroom_rooms_v_version_status";`)
}
