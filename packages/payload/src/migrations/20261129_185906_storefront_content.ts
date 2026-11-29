import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_media_starter_asset" AS ENUM('heroes/home-hero', 'heroes/collection-dining-hero', 'heroes/showroom-hero', 'products/arc-sofa-packshot', 'products/arc-sofa-lifestyle', 'products/form-lounge-chair-packshot', 'products/form-lounge-chair-lifestyle', 'products/solace-swivel-chair-packshot', 'products/solace-swivel-chair-lifestyle', 'products/terra-dining-table-packshot', 'products/terra-dining-table-lifestyle', 'products/drift-daybed-packshot', 'products/drift-daybed-lifestyle', 'products/halo-floor-lamp-packshot', 'products/halo-floor-lamp-lifestyle', 'swatches/ivory-boucle', 'swatches/oatmeal-linen', 'swatches/sage-wool', 'swatches/charcoal-felt', 'swatches/terracotta-velvet', 'swatches/cognac-leather', 'swatches/espresso-leather', 'swatches/natural-oak', 'swatches/walnut', 'swatches/travertine');
  CREATE TYPE "payload"."enum_pages_blocks_bento_modules_size" AS ENUM('7x2', '8x2', '6x2', '4x2', '12x1', '8x1', '6x1', '5x1', '4x1', '3x1');
  CREATE TYPE "payload"."enum_pages_blocks_bento_register" AS ENUM('B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7');
  CREATE TYPE "payload"."enum_pages_surface" AS ENUM('both', 'web', 'app');
  CREATE TYPE "payload"."enum_pages_hero_impact" AS ENUM('none', 'high', 'medium', 'low');
  CREATE TYPE "payload"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__pages_v_blocks_bento_modules_size" AS ENUM('7x2', '8x2', '6x2', '4x2', '12x1', '8x1', '6x1', '5x1', '4x1', '3x1');
  CREATE TYPE "payload"."enum__pages_v_blocks_bento_register" AS ENUM('B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7');
  CREATE TYPE "payload"."enum__pages_v_version_surface" AS ENUM('both', 'web', 'app');
  CREATE TYPE "payload"."enum__pages_v_version_hero_impact" AS ENUM('none', 'high', 'medium', 'low');
  CREATE TYPE "payload"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum_products_category" AS ENUM('living', 'dining', 'bedroom', 'office', 'lighting', 'outdoor');
  CREATE TYPE "payload"."enum_products_delivery_class" AS ENUM('parcel', 'white-glove');
  CREATE TYPE "payload"."enum_products_ar_placement" AS ENUM('floor', 'wall');
  CREATE TYPE "payload"."enum_products_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__products_v_version_category" AS ENUM('living', 'dining', 'bedroom', 'office', 'lighting', 'outdoor');
  CREATE TYPE "payload"."enum__products_v_version_delivery_class" AS ENUM('parcel', 'white-glove');
  CREATE TYPE "payload"."enum__products_v_version_ar_placement" AS ENUM('floor', 'wall');
  CREATE TYPE "payload"."enum__products_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum_materials_family" AS ENUM('upholstery', 'leather', 'wood', 'stone', 'outdoor');
  CREATE TYPE "payload"."enum_spatial_models_status" AS ENUM('in-review', 'approved');
  CREATE TYPE "payload"."enum_spatial_models_credit_licence" AS ENUM('owned', 'commissioned', 'cc-by-4.0', 'cc0');
  CREATE TYPE "payload"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "payload"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "payload"."enum_payload_jobs_log_parent_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "payload"."enum_payload_jobs_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TABLE "payload"."pages_blocks_bento_modules" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"module_id" varchar,
  	"size" "payload"."enum_pages_blocks_bento_modules_size",
  	"dominant" boolean DEFAULT false,
  	"title" varchar,
  	"body" varchar,
  	"image_id" integer,
  	"action_label" varchar,
  	"action_href" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_bento" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"register" "payload"."enum_pages_blocks_bento_register" DEFAULT 'B1',
  	"heading" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_content" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_media_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_cta" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"action_label" varchar,
  	"action_href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_product_rail" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_model" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"model_id" integer,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"slug" varchar,
  	"surface" "payload"."enum_pages_surface" DEFAULT 'both',
  	"hero_impact" "payload"."enum_pages_hero_impact" DEFAULT 'high',
  	"hero_heading" varchar,
  	"hero_body" varchar,
  	"hero_media_id" integer,
  	"hero_action_label" varchar,
  	"hero_action_href" varchar,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "payload"."enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "payload"."pages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"products_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_bento_modules" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"module_id" varchar,
  	"size" "payload"."enum__pages_v_blocks_bento_modules_size",
  	"dominant" boolean DEFAULT false,
  	"title" varchar,
  	"body" varchar,
  	"image_id" integer,
  	"action_label" varchar,
  	"action_href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_bento" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"register" "payload"."enum__pages_v_blocks_bento_register" DEFAULT 'B1',
  	"heading" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_content" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_media_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_cta" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"action_label" varchar,
  	"action_href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_product_rail" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_model" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"model_id" integer,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_surface" "payload"."enum__pages_v_version_surface" DEFAULT 'both',
  	"version_hero_impact" "payload"."enum__pages_v_version_hero_impact" DEFAULT 'high',
  	"version_hero_heading" varchar,
  	"version_hero_body" varchar,
  	"version_hero_media_id" integer,
  	"version_hero_action_label" varchar,
  	"version_hero_action_href" varchar,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "payload"."enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "payload"."_pages_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"products_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload"."products_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"material_key" varchar
  );
  
  CREATE TABLE "payload"."products_material_mappings" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"option_value" varchar,
  	"material_id" integer,
  	"slot" varchar
  );
  
  CREATE TABLE "payload"."products_blocks_content" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."products_blocks_media_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."products_blocks_cta" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"action_label" varchar,
  	"action_href" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."products_blocks_model" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"model_id" integer,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."products" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"handle" varchar,
  	"medusa_id" varchar,
  	"category" "payload"."enum_products_category",
  	"collection" varchar,
  	"design_note" varchar,
  	"dimensions_mm_width" numeric,
  	"dimensions_mm_depth" numeric,
  	"dimensions_mm_height" numeric,
  	"weight_kg" numeric,
  	"care" varchar,
  	"lead_time_weeks" numeric,
  	"delivery_class" "payload"."enum_products_delivery_class" DEFAULT 'white-glove',
  	"spatial_model_id" integer,
  	"ar_placement" "payload"."enum_products_ar_placement" DEFAULT 'floor',
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "payload"."enum_products_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "payload"."products_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"materials_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload"."_products_v_version_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"material_key" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_products_v_version_material_mappings" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"option_value" varchar,
  	"material_id" integer,
  	"slot" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_products_v_blocks_content" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_products_v_blocks_media_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_products_v_blocks_cta" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"body" varchar,
  	"action_label" varchar,
  	"action_href" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_products_v_blocks_model" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"model_id" integer,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_products_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_handle" varchar,
  	"version_medusa_id" varchar,
  	"version_category" "payload"."enum__products_v_version_category",
  	"version_collection" varchar,
  	"version_design_note" varchar,
  	"version_dimensions_mm_width" numeric,
  	"version_dimensions_mm_depth" numeric,
  	"version_dimensions_mm_height" numeric,
  	"version_weight_kg" numeric,
  	"version_care" varchar,
  	"version_lead_time_weeks" numeric,
  	"version_delivery_class" "payload"."enum__products_v_version_delivery_class" DEFAULT 'white-glove',
  	"version_spatial_model_id" integer,
  	"version_ar_placement" "payload"."enum__products_v_version_ar_placement" DEFAULT 'floor',
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "payload"."enum__products_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "payload"."_products_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"materials_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload"."materials" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"key" varchar NOT NULL,
  	"family" "payload"."enum_materials_family" NOT NULL,
  	"swatch_id" integer,
  	"care" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."materials_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload"."spatial_models_material_slots" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar
  );
  
  CREATE TABLE "payload"."spatial_models_animation_clips" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar
  );
  
  CREATE TABLE "payload"."spatial_models" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"status" "payload"."enum_spatial_models_status" DEFAULT 'in-review' NOT NULL,
  	"bunny_url" varchar,
  	"scale" numeric DEFAULT 1 NOT NULL,
  	"position_x" numeric DEFAULT 0 NOT NULL,
  	"position_y" numeric DEFAULT 0 NOT NULL,
  	"position_z" numeric DEFAULT 0 NOT NULL,
  	"rotation_x" numeric DEFAULT 0 NOT NULL,
  	"rotation_y" numeric DEFAULT 0 NOT NULL,
  	"rotation_z" numeric DEFAULT 0 NOT NULL,
  	"bounds_mm_width" numeric,
  	"bounds_mm_height" numeric,
  	"bounds_mm_depth" numeric,
  	"triangles" numeric,
  	"credit_author" varchar,
  	"credit_licence" "payload"."enum_spatial_models_credit_licence" DEFAULT 'owned',
  	"credit_source_url" varchar,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"_stored" boolean,
  	"_transforms" jsonb,
  	"original_filename" varchar,
  	"original_url" varchar,
  	"original_mime_type" varchar,
  	"original_filesize" numeric,
  	"original_width" numeric,
  	"original_height" numeric,
  	"original_prefix" varchar,
  	"original__objectkey" varchar,
  	"original__stored" boolean,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "payload"."spatial_models_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload"."payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "payload"."enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb NOT NULL,
  	"output" jsonb,
  	"state" "payload"."enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb,
  	"parent_task_slug" "payload"."enum_payload_jobs_log_parent_task_slug",
  	"parent_task_i_d" varchar
  );
  
  CREATE TABLE "payload"."payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"meta" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "payload"."enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing_until" timestamp(3) with time zone,
  	"processing_token" varchar,
  	"concurrency_key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."payload_jobs_stats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"stats" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload"."media" ADD COLUMN "starter_asset" "payload"."enum_media_starter_asset";
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "pages_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "products_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "materials_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "spatial_models_id" integer;
  ALTER TABLE "payload"."pages_blocks_bento_modules" ADD CONSTRAINT "pages_blocks_bento_modules_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_bento_modules" ADD CONSTRAINT "pages_blocks_bento_modules_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_bento"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_bento" ADD CONSTRAINT "pages_blocks_bento_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_content" ADD CONSTRAINT "pages_blocks_content_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_media_block" ADD CONSTRAINT "pages_blocks_media_block_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_media_block" ADD CONSTRAINT "pages_blocks_media_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_cta" ADD CONSTRAINT "pages_blocks_cta_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_product_rail" ADD CONSTRAINT "pages_blocks_product_rail_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_model" ADD CONSTRAINT "pages_blocks_model_model_id_spatial_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "payload"."spatial_models"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_model" ADD CONSTRAINT "pages_blocks_model_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages" ADD CONSTRAINT "pages_hero_media_id_media_id_fk" FOREIGN KEY ("hero_media_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages" ADD CONSTRAINT "pages_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_rels" ADD CONSTRAINT "pages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_rels" ADD CONSTRAINT "pages_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_rels" ADD CONSTRAINT "pages_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" ADD CONSTRAINT "_pages_v_blocks_bento_modules_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" ADD CONSTRAINT "_pages_v_blocks_bento_modules_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_bento"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_bento" ADD CONSTRAINT "_pages_v_blocks_bento_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_content" ADD CONSTRAINT "_pages_v_blocks_content_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_media_block" ADD CONSTRAINT "_pages_v_blocks_media_block_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_media_block" ADD CONSTRAINT "_pages_v_blocks_media_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_cta" ADD CONSTRAINT "_pages_v_blocks_cta_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_product_rail" ADD CONSTRAINT "_pages_v_blocks_product_rail_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_model" ADD CONSTRAINT "_pages_v_blocks_model_model_id_spatial_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "payload"."spatial_models"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_model" ADD CONSTRAINT "_pages_v_blocks_model_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v" ADD CONSTRAINT "_pages_v_version_hero_media_id_media_id_fk" FOREIGN KEY ("version_hero_media_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v" ADD CONSTRAINT "_pages_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_gallery" ADD CONSTRAINT "products_gallery_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."products_gallery" ADD CONSTRAINT "products_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_material_mappings" ADD CONSTRAINT "products_material_mappings_material_id_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "payload"."materials"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."products_material_mappings" ADD CONSTRAINT "products_material_mappings_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_blocks_content" ADD CONSTRAINT "products_blocks_content_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_blocks_media_block" ADD CONSTRAINT "products_blocks_media_block_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."products_blocks_media_block" ADD CONSTRAINT "products_blocks_media_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_blocks_cta" ADD CONSTRAINT "products_blocks_cta_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_blocks_model" ADD CONSTRAINT "products_blocks_model_model_id_spatial_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "payload"."spatial_models"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."products_blocks_model" ADD CONSTRAINT "products_blocks_model_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products" ADD CONSTRAINT "products_spatial_model_id_spatial_models_id_fk" FOREIGN KEY ("spatial_model_id") REFERENCES "payload"."spatial_models"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."products" ADD CONSTRAINT "products_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."products_rels" ADD CONSTRAINT "products_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_rels" ADD CONSTRAINT "products_rels_materials_fk" FOREIGN KEY ("materials_id") REFERENCES "payload"."materials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."products_rels" ADD CONSTRAINT "products_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_version_gallery" ADD CONSTRAINT "_products_v_version_gallery_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_version_gallery" ADD CONSTRAINT "_products_v_version_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_version_material_mappings" ADD CONSTRAINT "_products_v_version_material_mappings_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_version_material_mappings" ADD CONSTRAINT "_products_v_version_material_mappings_material_id_m_8653b535_fk" FOREIGN KEY ("material_id") REFERENCES "payload"."materials"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_content" ADD CONSTRAINT "_products_v_blocks_content_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_media_block" ADD CONSTRAINT "_products_v_blocks_media_block_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_media_block" ADD CONSTRAINT "_products_v_blocks_media_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_cta" ADD CONSTRAINT "_products_v_blocks_cta_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_model" ADD CONSTRAINT "_products_v_blocks_model_model_id_spatial_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "payload"."spatial_models"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_model" ADD CONSTRAINT "_products_v_blocks_model_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v" ADD CONSTRAINT "_products_v_parent_id_products_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_products_v" ADD CONSTRAINT "_products_v_version_spatial_model_id_spatial_models_id_fk" FOREIGN KEY ("version_spatial_model_id") REFERENCES "payload"."spatial_models"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_products_v" ADD CONSTRAINT "_products_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_rels" ADD CONSTRAINT "_products_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_rels" ADD CONSTRAINT "_products_v_rels_materials_fk" FOREIGN KEY ("materials_id") REFERENCES "payload"."materials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_rels" ADD CONSTRAINT "_products_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."materials" ADD CONSTRAINT "materials_swatch_id_media_id_fk" FOREIGN KEY ("swatch_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."materials_rels" ADD CONSTRAINT "materials_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."materials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."materials_rels" ADD CONSTRAINT "materials_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."spatial_models_material_slots" ADD CONSTRAINT "spatial_models_material_slots_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."spatial_models"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."spatial_models_animation_clips" ADD CONSTRAINT "spatial_models_animation_clips_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."spatial_models"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."spatial_models_rels" ADD CONSTRAINT "spatial_models_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."spatial_models"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."spatial_models_rels" ADD CONSTRAINT "spatial_models_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_bento_modules_order_idx" ON "payload"."pages_blocks_bento_modules" USING btree ("_order");
  CREATE INDEX "pages_blocks_bento_modules_parent_id_idx" ON "payload"."pages_blocks_bento_modules" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_bento_modules_image_idx" ON "payload"."pages_blocks_bento_modules" USING btree ("image_id");
  CREATE INDEX "pages_blocks_bento_order_idx" ON "payload"."pages_blocks_bento" USING btree ("_order");
  CREATE INDEX "pages_blocks_bento_parent_id_idx" ON "payload"."pages_blocks_bento" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_bento_path_idx" ON "payload"."pages_blocks_bento" USING btree ("_path");
  CREATE INDEX "pages_blocks_content_order_idx" ON "payload"."pages_blocks_content" USING btree ("_order");
  CREATE INDEX "pages_blocks_content_parent_id_idx" ON "payload"."pages_blocks_content" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_content_path_idx" ON "payload"."pages_blocks_content" USING btree ("_path");
  CREATE INDEX "pages_blocks_media_block_order_idx" ON "payload"."pages_blocks_media_block" USING btree ("_order");
  CREATE INDEX "pages_blocks_media_block_parent_id_idx" ON "payload"."pages_blocks_media_block" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_media_block_path_idx" ON "payload"."pages_blocks_media_block" USING btree ("_path");
  CREATE INDEX "pages_blocks_media_block_media_idx" ON "payload"."pages_blocks_media_block" USING btree ("media_id");
  CREATE INDEX "pages_blocks_cta_order_idx" ON "payload"."pages_blocks_cta" USING btree ("_order");
  CREATE INDEX "pages_blocks_cta_parent_id_idx" ON "payload"."pages_blocks_cta" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_cta_path_idx" ON "payload"."pages_blocks_cta" USING btree ("_path");
  CREATE INDEX "pages_blocks_product_rail_order_idx" ON "payload"."pages_blocks_product_rail" USING btree ("_order");
  CREATE INDEX "pages_blocks_product_rail_parent_id_idx" ON "payload"."pages_blocks_product_rail" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_product_rail_path_idx" ON "payload"."pages_blocks_product_rail" USING btree ("_path");
  CREATE INDEX "pages_blocks_model_order_idx" ON "payload"."pages_blocks_model" USING btree ("_order");
  CREATE INDEX "pages_blocks_model_parent_id_idx" ON "payload"."pages_blocks_model" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_model_path_idx" ON "payload"."pages_blocks_model" USING btree ("_path");
  CREATE INDEX "pages_blocks_model_model_idx" ON "payload"."pages_blocks_model" USING btree ("model_id");
  CREATE UNIQUE INDEX "pages_slug_idx" ON "payload"."pages" USING btree ("slug");
  CREATE INDEX "pages_hero_hero_media_idx" ON "payload"."pages" USING btree ("hero_media_id");
  CREATE INDEX "pages_meta_meta_image_idx" ON "payload"."pages" USING btree ("meta_image_id");
  CREATE INDEX "pages_updated_at_idx" ON "payload"."pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "payload"."pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "payload"."pages" USING btree ("_status");
  CREATE INDEX "pages_rels_order_idx" ON "payload"."pages_rels" USING btree ("order");
  CREATE INDEX "pages_rels_parent_idx" ON "payload"."pages_rels" USING btree ("parent_id");
  CREATE INDEX "pages_rels_path_idx" ON "payload"."pages_rels" USING btree ("path");
  CREATE INDEX "pages_rels_products_id_idx" ON "payload"."pages_rels" USING btree ("products_id");
  CREATE INDEX "pages_rels_users_id_idx" ON "payload"."pages_rels" USING btree ("users_id");
  CREATE INDEX "_pages_v_blocks_bento_modules_order_idx" ON "payload"."_pages_v_blocks_bento_modules" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_bento_modules_parent_id_idx" ON "payload"."_pages_v_blocks_bento_modules" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_bento_modules_image_idx" ON "payload"."_pages_v_blocks_bento_modules" USING btree ("image_id");
  CREATE INDEX "_pages_v_blocks_bento_order_idx" ON "payload"."_pages_v_blocks_bento" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_bento_parent_id_idx" ON "payload"."_pages_v_blocks_bento" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_bento_path_idx" ON "payload"."_pages_v_blocks_bento" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_content_order_idx" ON "payload"."_pages_v_blocks_content" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_content_parent_id_idx" ON "payload"."_pages_v_blocks_content" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_content_path_idx" ON "payload"."_pages_v_blocks_content" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_media_block_order_idx" ON "payload"."_pages_v_blocks_media_block" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_media_block_parent_id_idx" ON "payload"."_pages_v_blocks_media_block" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_media_block_path_idx" ON "payload"."_pages_v_blocks_media_block" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_media_block_media_idx" ON "payload"."_pages_v_blocks_media_block" USING btree ("media_id");
  CREATE INDEX "_pages_v_blocks_cta_order_idx" ON "payload"."_pages_v_blocks_cta" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_cta_parent_id_idx" ON "payload"."_pages_v_blocks_cta" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_cta_path_idx" ON "payload"."_pages_v_blocks_cta" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_product_rail_order_idx" ON "payload"."_pages_v_blocks_product_rail" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_product_rail_parent_id_idx" ON "payload"."_pages_v_blocks_product_rail" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_product_rail_path_idx" ON "payload"."_pages_v_blocks_product_rail" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_model_order_idx" ON "payload"."_pages_v_blocks_model" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_model_parent_id_idx" ON "payload"."_pages_v_blocks_model" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_model_path_idx" ON "payload"."_pages_v_blocks_model" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_model_model_idx" ON "payload"."_pages_v_blocks_model" USING btree ("model_id");
  CREATE INDEX "_pages_v_parent_idx" ON "payload"."_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_slug_idx" ON "payload"."_pages_v" USING btree ("version_slug");
  CREATE INDEX "_pages_v_version_hero_version_hero_media_idx" ON "payload"."_pages_v" USING btree ("version_hero_media_id");
  CREATE INDEX "_pages_v_version_meta_version_meta_image_idx" ON "payload"."_pages_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "payload"."_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "payload"."_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "payload"."_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "payload"."_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "payload"."_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_latest_idx" ON "payload"."_pages_v" USING btree ("latest");
  CREATE INDEX "_pages_v_autosave_idx" ON "payload"."_pages_v" USING btree ("autosave");
  CREATE INDEX "_pages_v_rels_order_idx" ON "payload"."_pages_v_rels" USING btree ("order");
  CREATE INDEX "_pages_v_rels_parent_idx" ON "payload"."_pages_v_rels" USING btree ("parent_id");
  CREATE INDEX "_pages_v_rels_path_idx" ON "payload"."_pages_v_rels" USING btree ("path");
  CREATE INDEX "_pages_v_rels_products_id_idx" ON "payload"."_pages_v_rels" USING btree ("products_id");
  CREATE INDEX "_pages_v_rels_users_id_idx" ON "payload"."_pages_v_rels" USING btree ("users_id");
  CREATE INDEX "products_gallery_order_idx" ON "payload"."products_gallery" USING btree ("_order");
  CREATE INDEX "products_gallery_parent_id_idx" ON "payload"."products_gallery" USING btree ("_parent_id");
  CREATE INDEX "products_gallery_image_idx" ON "payload"."products_gallery" USING btree ("image_id");
  CREATE INDEX "products_material_mappings_order_idx" ON "payload"."products_material_mappings" USING btree ("_order");
  CREATE INDEX "products_material_mappings_parent_id_idx" ON "payload"."products_material_mappings" USING btree ("_parent_id");
  CREATE INDEX "products_material_mappings_material_idx" ON "payload"."products_material_mappings" USING btree ("material_id");
  CREATE INDEX "products_blocks_content_order_idx" ON "payload"."products_blocks_content" USING btree ("_order");
  CREATE INDEX "products_blocks_content_parent_id_idx" ON "payload"."products_blocks_content" USING btree ("_parent_id");
  CREATE INDEX "products_blocks_content_path_idx" ON "payload"."products_blocks_content" USING btree ("_path");
  CREATE INDEX "products_blocks_media_block_order_idx" ON "payload"."products_blocks_media_block" USING btree ("_order");
  CREATE INDEX "products_blocks_media_block_parent_id_idx" ON "payload"."products_blocks_media_block" USING btree ("_parent_id");
  CREATE INDEX "products_blocks_media_block_path_idx" ON "payload"."products_blocks_media_block" USING btree ("_path");
  CREATE INDEX "products_blocks_media_block_media_idx" ON "payload"."products_blocks_media_block" USING btree ("media_id");
  CREATE INDEX "products_blocks_cta_order_idx" ON "payload"."products_blocks_cta" USING btree ("_order");
  CREATE INDEX "products_blocks_cta_parent_id_idx" ON "payload"."products_blocks_cta" USING btree ("_parent_id");
  CREATE INDEX "products_blocks_cta_path_idx" ON "payload"."products_blocks_cta" USING btree ("_path");
  CREATE INDEX "products_blocks_model_order_idx" ON "payload"."products_blocks_model" USING btree ("_order");
  CREATE INDEX "products_blocks_model_parent_id_idx" ON "payload"."products_blocks_model" USING btree ("_parent_id");
  CREATE INDEX "products_blocks_model_path_idx" ON "payload"."products_blocks_model" USING btree ("_path");
  CREATE INDEX "products_blocks_model_model_idx" ON "payload"."products_blocks_model" USING btree ("model_id");
  CREATE UNIQUE INDEX "products_handle_idx" ON "payload"."products" USING btree ("handle");
  CREATE UNIQUE INDEX "products_medusa_id_idx" ON "payload"."products" USING btree ("medusa_id");
  CREATE INDEX "products_spatial_model_idx" ON "payload"."products" USING btree ("spatial_model_id");
  CREATE INDEX "products_meta_meta_image_idx" ON "payload"."products" USING btree ("meta_image_id");
  CREATE INDEX "products_updated_at_idx" ON "payload"."products" USING btree ("updated_at");
  CREATE INDEX "products_created_at_idx" ON "payload"."products" USING btree ("created_at");
  CREATE INDEX "products__status_idx" ON "payload"."products" USING btree ("_status");
  CREATE INDEX "products_rels_order_idx" ON "payload"."products_rels" USING btree ("order");
  CREATE INDEX "products_rels_parent_idx" ON "payload"."products_rels" USING btree ("parent_id");
  CREATE INDEX "products_rels_path_idx" ON "payload"."products_rels" USING btree ("path");
  CREATE INDEX "products_rels_materials_id_idx" ON "payload"."products_rels" USING btree ("materials_id");
  CREATE INDEX "products_rels_users_id_idx" ON "payload"."products_rels" USING btree ("users_id");
  CREATE INDEX "_products_v_version_gallery_order_idx" ON "payload"."_products_v_version_gallery" USING btree ("_order");
  CREATE INDEX "_products_v_version_gallery_parent_id_idx" ON "payload"."_products_v_version_gallery" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_gallery_image_idx" ON "payload"."_products_v_version_gallery" USING btree ("image_id");
  CREATE INDEX "_products_v_version_material_mappings_order_idx" ON "payload"."_products_v_version_material_mappings" USING btree ("_order");
  CREATE INDEX "_products_v_version_material_mappings_parent_id_idx" ON "payload"."_products_v_version_material_mappings" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_material_mappings_material_idx" ON "payload"."_products_v_version_material_mappings" USING btree ("material_id");
  CREATE INDEX "_products_v_blocks_content_order_idx" ON "payload"."_products_v_blocks_content" USING btree ("_order");
  CREATE INDEX "_products_v_blocks_content_parent_id_idx" ON "payload"."_products_v_blocks_content" USING btree ("_parent_id");
  CREATE INDEX "_products_v_blocks_content_path_idx" ON "payload"."_products_v_blocks_content" USING btree ("_path");
  CREATE INDEX "_products_v_blocks_media_block_order_idx" ON "payload"."_products_v_blocks_media_block" USING btree ("_order");
  CREATE INDEX "_products_v_blocks_media_block_parent_id_idx" ON "payload"."_products_v_blocks_media_block" USING btree ("_parent_id");
  CREATE INDEX "_products_v_blocks_media_block_path_idx" ON "payload"."_products_v_blocks_media_block" USING btree ("_path");
  CREATE INDEX "_products_v_blocks_media_block_media_idx" ON "payload"."_products_v_blocks_media_block" USING btree ("media_id");
  CREATE INDEX "_products_v_blocks_cta_order_idx" ON "payload"."_products_v_blocks_cta" USING btree ("_order");
  CREATE INDEX "_products_v_blocks_cta_parent_id_idx" ON "payload"."_products_v_blocks_cta" USING btree ("_parent_id");
  CREATE INDEX "_products_v_blocks_cta_path_idx" ON "payload"."_products_v_blocks_cta" USING btree ("_path");
  CREATE INDEX "_products_v_blocks_model_order_idx" ON "payload"."_products_v_blocks_model" USING btree ("_order");
  CREATE INDEX "_products_v_blocks_model_parent_id_idx" ON "payload"."_products_v_blocks_model" USING btree ("_parent_id");
  CREATE INDEX "_products_v_blocks_model_path_idx" ON "payload"."_products_v_blocks_model" USING btree ("_path");
  CREATE INDEX "_products_v_blocks_model_model_idx" ON "payload"."_products_v_blocks_model" USING btree ("model_id");
  CREATE INDEX "_products_v_parent_idx" ON "payload"."_products_v" USING btree ("parent_id");
  CREATE INDEX "_products_v_version_version_handle_idx" ON "payload"."_products_v" USING btree ("version_handle");
  CREATE INDEX "_products_v_version_version_medusa_id_idx" ON "payload"."_products_v" USING btree ("version_medusa_id");
  CREATE INDEX "_products_v_version_version_spatial_model_idx" ON "payload"."_products_v" USING btree ("version_spatial_model_id");
  CREATE INDEX "_products_v_version_meta_version_meta_image_idx" ON "payload"."_products_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_products_v_version_version_updated_at_idx" ON "payload"."_products_v" USING btree ("version_updated_at");
  CREATE INDEX "_products_v_version_version_created_at_idx" ON "payload"."_products_v" USING btree ("version_created_at");
  CREATE INDEX "_products_v_version_version__status_idx" ON "payload"."_products_v" USING btree ("version__status");
  CREATE INDEX "_products_v_created_at_idx" ON "payload"."_products_v" USING btree ("created_at");
  CREATE INDEX "_products_v_updated_at_idx" ON "payload"."_products_v" USING btree ("updated_at");
  CREATE INDEX "_products_v_latest_idx" ON "payload"."_products_v" USING btree ("latest");
  CREATE INDEX "_products_v_autosave_idx" ON "payload"."_products_v" USING btree ("autosave");
  CREATE INDEX "_products_v_rels_order_idx" ON "payload"."_products_v_rels" USING btree ("order");
  CREATE INDEX "_products_v_rels_parent_idx" ON "payload"."_products_v_rels" USING btree ("parent_id");
  CREATE INDEX "_products_v_rels_path_idx" ON "payload"."_products_v_rels" USING btree ("path");
  CREATE INDEX "_products_v_rels_materials_id_idx" ON "payload"."_products_v_rels" USING btree ("materials_id");
  CREATE INDEX "_products_v_rels_users_id_idx" ON "payload"."_products_v_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "materials_key_idx" ON "payload"."materials" USING btree ("key");
  CREATE INDEX "materials_swatch_idx" ON "payload"."materials" USING btree ("swatch_id");
  CREATE INDEX "materials_updated_at_idx" ON "payload"."materials" USING btree ("updated_at");
  CREATE INDEX "materials_created_at_idx" ON "payload"."materials" USING btree ("created_at");
  CREATE INDEX "materials_rels_order_idx" ON "payload"."materials_rels" USING btree ("order");
  CREATE INDEX "materials_rels_parent_idx" ON "payload"."materials_rels" USING btree ("parent_id");
  CREATE INDEX "materials_rels_path_idx" ON "payload"."materials_rels" USING btree ("path");
  CREATE INDEX "materials_rels_users_id_idx" ON "payload"."materials_rels" USING btree ("users_id");
  CREATE INDEX "spatial_models_material_slots_order_idx" ON "payload"."spatial_models_material_slots" USING btree ("_order");
  CREATE INDEX "spatial_models_material_slots_parent_id_idx" ON "payload"."spatial_models_material_slots" USING btree ("_parent_id");
  CREATE INDEX "spatial_models_animation_clips_order_idx" ON "payload"."spatial_models_animation_clips" USING btree ("_order");
  CREATE INDEX "spatial_models_animation_clips_parent_id_idx" ON "payload"."spatial_models_animation_clips" USING btree ("_parent_id");
  CREATE INDEX "spatial_models_updated_at_idx" ON "payload"."spatial_models" USING btree ("updated_at");
  CREATE INDEX "spatial_models_created_at_idx" ON "payload"."spatial_models" USING btree ("created_at");
  CREATE UNIQUE INDEX "spatial_models_filename_idx" ON "payload"."spatial_models" USING btree ("filename");
  CREATE INDEX "spatial_models_original_original_filename_idx" ON "payload"."spatial_models" USING btree ("original_filename");
  CREATE INDEX "spatial_models_rels_order_idx" ON "payload"."spatial_models_rels" USING btree ("order");
  CREATE INDEX "spatial_models_rels_parent_idx" ON "payload"."spatial_models_rels" USING btree ("parent_id");
  CREATE INDEX "spatial_models_rels_path_idx" ON "payload"."spatial_models_rels" USING btree ("path");
  CREATE INDEX "spatial_models_rels_users_id_idx" ON "payload"."spatial_models_rels" USING btree ("users_id");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload"."payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload"."payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload"."payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload"."payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload"."payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload"."payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload"."payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload"."payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_until_idx" ON "payload"."payload_jobs" USING btree ("processing_until");
  CREATE INDEX "payload_jobs_concurrency_key_idx" ON "payload"."payload_jobs" USING btree ("concurrency_key");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload"."payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload"."payload_jobs" USING btree ("created_at");
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "payload"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_materials_fk" FOREIGN KEY ("materials_id") REFERENCES "payload"."materials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_spatial_models_fk" FOREIGN KEY ("spatial_models_id") REFERENCES "payload"."spatial_models"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_products_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("products_id");
  CREATE INDEX "payload_locked_documents_rels_materials_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("materials_id");
  CREATE INDEX "payload_locked_documents_rels_spatial_models_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("spatial_models_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Written by hand: the generated down() dropped every table, the initial
  // migration's included. This one drops only what up() created; dropping a
  // column also drops its foreign key and index.
  await db.execute(sql`
  DROP TABLE "payload"."payload_jobs_stats" CASCADE;
  DROP TABLE "payload"."payload_jobs" CASCADE;
  DROP TABLE "payload"."payload_jobs_log" CASCADE;
  DROP TABLE "payload"."spatial_models_rels" CASCADE;
  DROP TABLE "payload"."spatial_models" CASCADE;
  DROP TABLE "payload"."spatial_models_animation_clips" CASCADE;
  DROP TABLE "payload"."spatial_models_material_slots" CASCADE;
  DROP TABLE "payload"."materials_rels" CASCADE;
  DROP TABLE "payload"."materials" CASCADE;
  DROP TABLE "payload"."_products_v_rels" CASCADE;
  DROP TABLE "payload"."_products_v" CASCADE;
  DROP TABLE "payload"."_products_v_blocks_model" CASCADE;
  DROP TABLE "payload"."_products_v_blocks_cta" CASCADE;
  DROP TABLE "payload"."_products_v_blocks_media_block" CASCADE;
  DROP TABLE "payload"."_products_v_blocks_content" CASCADE;
  DROP TABLE "payload"."_products_v_version_material_mappings" CASCADE;
  DROP TABLE "payload"."_products_v_version_gallery" CASCADE;
  DROP TABLE "payload"."products_rels" CASCADE;
  DROP TABLE "payload"."products" CASCADE;
  DROP TABLE "payload"."products_blocks_model" CASCADE;
  DROP TABLE "payload"."products_blocks_cta" CASCADE;
  DROP TABLE "payload"."products_blocks_media_block" CASCADE;
  DROP TABLE "payload"."products_blocks_content" CASCADE;
  DROP TABLE "payload"."products_material_mappings" CASCADE;
  DROP TABLE "payload"."products_gallery" CASCADE;
  DROP TABLE "payload"."_pages_v_rels" CASCADE;
  DROP TABLE "payload"."_pages_v" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_model" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_product_rail" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_cta" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_media_block" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_content" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_bento" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_bento_modules" CASCADE;
  DROP TABLE "payload"."pages_rels" CASCADE;
  DROP TABLE "payload"."pages" CASCADE;
  DROP TABLE "payload"."pages_blocks_model" CASCADE;
  DROP TABLE "payload"."pages_blocks_product_rail" CASCADE;
  DROP TABLE "payload"."pages_blocks_cta" CASCADE;
  DROP TABLE "payload"."pages_blocks_media_block" CASCADE;
  DROP TABLE "payload"."pages_blocks_content" CASCADE;
  DROP TABLE "payload"."pages_blocks_bento" CASCADE;
  DROP TABLE "payload"."pages_blocks_bento_modules" CASCADE;
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "pages_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "products_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "materials_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "spatial_models_id";
  ALTER TABLE "payload"."media" DROP COLUMN "starter_asset";
  DROP TYPE "payload"."enum_payload_jobs_task_slug";
  DROP TYPE "payload"."enum_payload_jobs_log_parent_task_slug";
  DROP TYPE "payload"."enum_payload_jobs_log_state";
  DROP TYPE "payload"."enum_payload_jobs_log_task_slug";
  DROP TYPE "payload"."enum_spatial_models_credit_licence";
  DROP TYPE "payload"."enum_spatial_models_status";
  DROP TYPE "payload"."enum_materials_family";
  DROP TYPE "payload"."enum__products_v_version_status";
  DROP TYPE "payload"."enum__products_v_version_ar_placement";
  DROP TYPE "payload"."enum__products_v_version_delivery_class";
  DROP TYPE "payload"."enum__products_v_version_category";
  DROP TYPE "payload"."enum_products_status";
  DROP TYPE "payload"."enum_products_ar_placement";
  DROP TYPE "payload"."enum_products_delivery_class";
  DROP TYPE "payload"."enum_products_category";
  DROP TYPE "payload"."enum__pages_v_version_status";
  DROP TYPE "payload"."enum__pages_v_version_hero_impact";
  DROP TYPE "payload"."enum__pages_v_version_surface";
  DROP TYPE "payload"."enum__pages_v_blocks_bento_register";
  DROP TYPE "payload"."enum__pages_v_blocks_bento_modules_size";
  DROP TYPE "payload"."enum_pages_status";
  DROP TYPE "payload"."enum_pages_hero_impact";
  DROP TYPE "payload"."enum_pages_surface";
  DROP TYPE "payload"."enum_pages_blocks_bento_register";
  DROP TYPE "payload"."enum_pages_blocks_bento_modules_size";
  DROP TYPE "payload"."enum_media_starter_asset";`)
}
