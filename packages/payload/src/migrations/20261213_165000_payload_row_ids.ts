import type { MigrateUpArgs } from '@payloadcms/db-postgres';
import { migrateSQLRowIDs } from '@payloadcms/db-postgres/migration-utils';

export const plan = {
    "createStatements": [
      "CREATE TABLE \"payload\".\"__payload_rows_1\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"product_id\" varchar NOT NULL,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_3\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"register\" \"payload\".\"enum_pages_blocks_bento_register\" DEFAULT 'B1',\n\t\"heading\" varchar,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_5\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"module_id\" varchar,\n\t\"size\" \"payload\".\"enum_pages_blocks_bento_modules_size\",\n\t\"dominant\" boolean DEFAULT false,\n\t\"title\" varchar,\n\t\"body\" varchar,\n\t\"image_id\" integer,\n\t\"action_label\" varchar,\n\t\"action_href\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_7\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"heading\" varchar,\n\t\"body\" varchar,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_9\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"media_id\" integer,\n\t\"caption\" varchar,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_11\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"heading\" varchar,\n\t\"body\" varchar,\n\t\"action_label\" varchar,\n\t\"action_href\" varchar,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_13\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"heading\" varchar,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_15\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"heading\" varchar,\n\t\"model_id\" integer,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_17\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"title\" varchar,\n\t\"medusa_id\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_19\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"image_id\" integer,\n\t\"material_key\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_21\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"option_value\" varchar,\n\t\"material_id\" integer,\n\t\"slot\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_23\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"heading\" varchar,\n\t\"body\" varchar,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_25\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"media_id\" integer,\n\t\"caption\" varchar,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_27\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"heading\" varchar,\n\t\"body\" varchar,\n\t\"action_label\" varchar,\n\t\"action_href\" varchar,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_29\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"_path\" text NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"heading\" varchar,\n\t\"model_id\" integer,\n\t\"block_name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_31\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_33\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"name\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_35\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"product_id\" integer NOT NULL,\n\t\"material_key\" varchar NOT NULL,\n\t\"x_mm\" numeric NOT NULL,\n\t\"y_mm\" numeric NOT NULL,\n\t\"rotation_deg\" numeric DEFAULT 0 NOT NULL,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_37\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"feature\" varchar NOT NULL,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_39\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"heading\" varchar,\n\t\"body\" varchar,\n\t\"image_id\" integer,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_41\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"title\" varchar NOT NULL,\n\t\"variant_id\" varchar,\n\t\"quantity\" numeric NOT NULL,\n\t\"unit_price\" numeric NOT NULL,\n\t\"_uuid\" varchar\n);\n",
      "CREATE TABLE \"payload\".\"__payload_rows_43\" (\n\t\"_order\" integer NOT NULL,\n\t\"_parent_id\" integer NOT NULL,\n\t\"id\" serial PRIMARY KEY NOT NULL,\n\t\"executed_at\" timestamp(3) with time zone NOT NULL,\n\t\"completed_at\" timestamp(3) with time zone NOT NULL,\n\t\"task_slug\" \"payload\".\"enum_payload_jobs_log_task_slug\" NOT NULL,\n\t\"task_i_d\" varchar NOT NULL,\n\t\"input\" jsonb NOT NULL,\n\t\"output\" jsonb,\n\t\"state\" \"payload\".\"enum_payload_jobs_log_state\" NOT NULL,\n\t\"error\" jsonb,\n\t\"parent_task_slug\" \"payload\".\"enum_payload_jobs_log_parent_task_slug\",\n\t\"parent_task_i_d\" varchar,\n\t\"_uuid\" varchar\n);\n",
      "ALTER TABLE \"payload\".\"__payload_rows_1\" ADD CONSTRAINT \"wishlists_items_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"wishlists\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_3\" ADD CONSTRAINT \"pages_blocks_bento_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"pages\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_5\" ADD CONSTRAINT \"pages_blocks_bento_modules_image_id_media_id_fk\" FOREIGN KEY (\"image_id\") REFERENCES \"payload\".\"media\"(\"id\") ON DELETE set null ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_5\" ADD CONSTRAINT \"pages_blocks_bento_modules_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"__payload_rows_3\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_7\" ADD CONSTRAINT \"pages_blocks_content_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"pages\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_9\" ADD CONSTRAINT \"pages_blocks_media_block_media_id_media_id_fk\" FOREIGN KEY (\"media_id\") REFERENCES \"payload\".\"media\"(\"id\") ON DELETE set null ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_9\" ADD CONSTRAINT \"pages_blocks_media_block_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"pages\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_11\" ADD CONSTRAINT \"pages_blocks_cta_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"pages\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_13\" ADD CONSTRAINT \"pages_blocks_product_rail_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"pages\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_15\" ADD CONSTRAINT \"pages_blocks_model_model_id_spatial_models_id_fk\" FOREIGN KEY (\"model_id\") REFERENCES \"payload\".\"spatial_models\"(\"id\") ON DELETE set null ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_15\" ADD CONSTRAINT \"pages_blocks_model_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"pages\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_17\" ADD CONSTRAINT \"products_variants_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"products\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_19\" ADD CONSTRAINT \"products_gallery_image_id_media_id_fk\" FOREIGN KEY (\"image_id\") REFERENCES \"payload\".\"media\"(\"id\") ON DELETE set null ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_19\" ADD CONSTRAINT \"products_gallery_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"products\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_21\" ADD CONSTRAINT \"products_material_mappings_material_id_materials_id_fk\" FOREIGN KEY (\"material_id\") REFERENCES \"payload\".\"materials\"(\"id\") ON DELETE set null ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_21\" ADD CONSTRAINT \"products_material_mappings_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"products\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_23\" ADD CONSTRAINT \"products_blocks_content_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"products\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_25\" ADD CONSTRAINT \"products_blocks_media_block_media_id_media_id_fk\" FOREIGN KEY (\"media_id\") REFERENCES \"payload\".\"media\"(\"id\") ON DELETE set null ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_25\" ADD CONSTRAINT \"products_blocks_media_block_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"products\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_27\" ADD CONSTRAINT \"products_blocks_cta_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"products\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_29\" ADD CONSTRAINT \"products_blocks_model_model_id_spatial_models_id_fk\" FOREIGN KEY (\"model_id\") REFERENCES \"payload\".\"spatial_models\"(\"id\") ON DELETE set null ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_29\" ADD CONSTRAINT \"products_blocks_model_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"products\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_31\" ADD CONSTRAINT \"spatial_models_material_slots_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"spatial_models\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_33\" ADD CONSTRAINT \"spatial_models_animation_clips_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"spatial_models\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_35\" ADD CONSTRAINT \"room_projects_placements_product_id_products_id_fk\" FOREIGN KEY (\"product_id\") REFERENCES \"payload\".\"products\"(\"id\") ON DELETE set null ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_35\" ADD CONSTRAINT \"room_projects_placements_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"room_projects\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_37\" ADD CONSTRAINT \"membership_plans_features_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"membership_plans\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_39\" ADD CONSTRAINT \"showroom_rooms_tour_image_id_media_id_fk\" FOREIGN KEY (\"image_id\") REFERENCES \"payload\".\"media\"(\"id\") ON DELETE set null ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_39\" ADD CONSTRAINT \"showroom_rooms_tour_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"showroom_rooms\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_41\" ADD CONSTRAINT \"quotes_lines_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"quotes\"(\"id\") ON DELETE cascade ON UPDATE no action;",
      "ALTER TABLE \"payload\".\"__payload_rows_43\" ADD CONSTRAINT \"payload_jobs_log_parent_id_fk\" FOREIGN KEY (\"_parent_id\") REFERENCES \"payload\".\"payload_jobs\"(\"id\") ON DELETE cascade ON UPDATE no action;"
    ],
    "dialect": "postgresql",
    "idType": "number",
    "indexStatements": [
      "CREATE INDEX \"wishlists_items_order_idx\" ON \"payload\".\"wishlists_items\" USING btree (\"_order\");",
      "CREATE INDEX \"wishlists_items_parent_id_idx\" ON \"payload\".\"wishlists_items\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"wishlists_items_parent_uuid_idx\" ON \"payload\".\"wishlists_items\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"pages_blocks_bento_modules_order_idx\" ON \"payload\".\"pages_blocks_bento_modules\" USING btree (\"_order\");",
      "CREATE INDEX \"pages_blocks_bento_modules_parent_id_idx\" ON \"payload\".\"pages_blocks_bento_modules\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"pages_blocks_bento_modules_image_idx\" ON \"payload\".\"pages_blocks_bento_modules\" USING btree (\"image_id\");",
      "CREATE UNIQUE INDEX \"pages_blocks_bento_modules_parent_uuid_idx\" ON \"payload\".\"pages_blocks_bento_modules\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"pages_blocks_bento_order_idx\" ON \"payload\".\"pages_blocks_bento\" USING btree (\"_order\");",
      "CREATE INDEX \"pages_blocks_bento_parent_id_idx\" ON \"payload\".\"pages_blocks_bento\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"pages_blocks_bento_path_idx\" ON \"payload\".\"pages_blocks_bento\" USING btree (\"_path\");",
      "CREATE INDEX \"pages_blocks_content_order_idx\" ON \"payload\".\"pages_blocks_content\" USING btree (\"_order\");",
      "CREATE INDEX \"pages_blocks_content_parent_id_idx\" ON \"payload\".\"pages_blocks_content\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"pages_blocks_content_path_idx\" ON \"payload\".\"pages_blocks_content\" USING btree (\"_path\");",
      "CREATE INDEX \"pages_blocks_media_block_order_idx\" ON \"payload\".\"pages_blocks_media_block\" USING btree (\"_order\");",
      "CREATE INDEX \"pages_blocks_media_block_parent_id_idx\" ON \"payload\".\"pages_blocks_media_block\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"pages_blocks_media_block_path_idx\" ON \"payload\".\"pages_blocks_media_block\" USING btree (\"_path\");",
      "CREATE INDEX \"pages_blocks_media_block_media_idx\" ON \"payload\".\"pages_blocks_media_block\" USING btree (\"media_id\");",
      "CREATE INDEX \"pages_blocks_cta_order_idx\" ON \"payload\".\"pages_blocks_cta\" USING btree (\"_order\");",
      "CREATE INDEX \"pages_blocks_cta_parent_id_idx\" ON \"payload\".\"pages_blocks_cta\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"pages_blocks_cta_path_idx\" ON \"payload\".\"pages_blocks_cta\" USING btree (\"_path\");",
      "CREATE INDEX \"pages_blocks_product_rail_order_idx\" ON \"payload\".\"pages_blocks_product_rail\" USING btree (\"_order\");",
      "CREATE INDEX \"pages_blocks_product_rail_parent_id_idx\" ON \"payload\".\"pages_blocks_product_rail\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"pages_blocks_product_rail_path_idx\" ON \"payload\".\"pages_blocks_product_rail\" USING btree (\"_path\");",
      "CREATE INDEX \"pages_blocks_model_order_idx\" ON \"payload\".\"pages_blocks_model\" USING btree (\"_order\");",
      "CREATE INDEX \"pages_blocks_model_parent_id_idx\" ON \"payload\".\"pages_blocks_model\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"pages_blocks_model_path_idx\" ON \"payload\".\"pages_blocks_model\" USING btree (\"_path\");",
      "CREATE INDEX \"pages_blocks_model_model_idx\" ON \"payload\".\"pages_blocks_model\" USING btree (\"model_id\");",
      "CREATE INDEX \"products_variants_order_idx\" ON \"payload\".\"products_variants\" USING btree (\"_order\");",
      "CREATE INDEX \"products_variants_parent_id_idx\" ON \"payload\".\"products_variants\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"products_variants_medusa_id_idx\" ON \"payload\".\"products_variants\" USING btree (\"medusa_id\");",
      "CREATE UNIQUE INDEX \"products_variants_parent_uuid_idx\" ON \"payload\".\"products_variants\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"products_gallery_order_idx\" ON \"payload\".\"products_gallery\" USING btree (\"_order\");",
      "CREATE INDEX \"products_gallery_parent_id_idx\" ON \"payload\".\"products_gallery\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"products_gallery_image_idx\" ON \"payload\".\"products_gallery\" USING btree (\"image_id\");",
      "CREATE UNIQUE INDEX \"products_gallery_parent_uuid_idx\" ON \"payload\".\"products_gallery\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"products_material_mappings_order_idx\" ON \"payload\".\"products_material_mappings\" USING btree (\"_order\");",
      "CREATE INDEX \"products_material_mappings_parent_id_idx\" ON \"payload\".\"products_material_mappings\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"products_material_mappings_material_idx\" ON \"payload\".\"products_material_mappings\" USING btree (\"material_id\");",
      "CREATE UNIQUE INDEX \"products_material_mappings_parent_uuid_idx\" ON \"payload\".\"products_material_mappings\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"products_blocks_content_order_idx\" ON \"payload\".\"products_blocks_content\" USING btree (\"_order\");",
      "CREATE INDEX \"products_blocks_content_parent_id_idx\" ON \"payload\".\"products_blocks_content\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"products_blocks_content_path_idx\" ON \"payload\".\"products_blocks_content\" USING btree (\"_path\");",
      "CREATE INDEX \"products_blocks_media_block_order_idx\" ON \"payload\".\"products_blocks_media_block\" USING btree (\"_order\");",
      "CREATE INDEX \"products_blocks_media_block_parent_id_idx\" ON \"payload\".\"products_blocks_media_block\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"products_blocks_media_block_path_idx\" ON \"payload\".\"products_blocks_media_block\" USING btree (\"_path\");",
      "CREATE INDEX \"products_blocks_media_block_media_idx\" ON \"payload\".\"products_blocks_media_block\" USING btree (\"media_id\");",
      "CREATE INDEX \"products_blocks_cta_order_idx\" ON \"payload\".\"products_blocks_cta\" USING btree (\"_order\");",
      "CREATE INDEX \"products_blocks_cta_parent_id_idx\" ON \"payload\".\"products_blocks_cta\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"products_blocks_cta_path_idx\" ON \"payload\".\"products_blocks_cta\" USING btree (\"_path\");",
      "CREATE INDEX \"products_blocks_model_order_idx\" ON \"payload\".\"products_blocks_model\" USING btree (\"_order\");",
      "CREATE INDEX \"products_blocks_model_parent_id_idx\" ON \"payload\".\"products_blocks_model\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"products_blocks_model_path_idx\" ON \"payload\".\"products_blocks_model\" USING btree (\"_path\");",
      "CREATE INDEX \"products_blocks_model_model_idx\" ON \"payload\".\"products_blocks_model\" USING btree (\"model_id\");",
      "CREATE INDEX \"spatial_models_material_slots_order_idx\" ON \"payload\".\"spatial_models_material_slots\" USING btree (\"_order\");",
      "CREATE INDEX \"spatial_models_material_slots_parent_id_idx\" ON \"payload\".\"spatial_models_material_slots\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"spatial_models_material_slots_parent_uuid_idx\" ON \"payload\".\"spatial_models_material_slots\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"spatial_models_animation_clips_order_idx\" ON \"payload\".\"spatial_models_animation_clips\" USING btree (\"_order\");",
      "CREATE INDEX \"spatial_models_animation_clips_parent_id_idx\" ON \"payload\".\"spatial_models_animation_clips\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"spatial_models_animation_clips_parent_uuid_idx\" ON \"payload\".\"spatial_models_animation_clips\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"room_projects_placements_order_idx\" ON \"payload\".\"room_projects_placements\" USING btree (\"_order\");",
      "CREATE INDEX \"room_projects_placements_parent_id_idx\" ON \"payload\".\"room_projects_placements\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"room_projects_placements_product_idx\" ON \"payload\".\"room_projects_placements\" USING btree (\"product_id\");",
      "CREATE UNIQUE INDEX \"room_projects_placements_parent_uuid_idx\" ON \"payload\".\"room_projects_placements\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"membership_plans_features_order_idx\" ON \"payload\".\"membership_plans_features\" USING btree (\"_order\");",
      "CREATE INDEX \"membership_plans_features_parent_id_idx\" ON \"payload\".\"membership_plans_features\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"membership_plans_features_parent_uuid_idx\" ON \"payload\".\"membership_plans_features\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"showroom_rooms_tour_order_idx\" ON \"payload\".\"showroom_rooms_tour\" USING btree (\"_order\");",
      "CREATE INDEX \"showroom_rooms_tour_parent_id_idx\" ON \"payload\".\"showroom_rooms_tour\" USING btree (\"_parent_id\");",
      "CREATE INDEX \"showroom_rooms_tour_image_idx\" ON \"payload\".\"showroom_rooms_tour\" USING btree (\"image_id\");",
      "CREATE UNIQUE INDEX \"showroom_rooms_tour_parent_uuid_idx\" ON \"payload\".\"showroom_rooms_tour\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"quotes_lines_order_idx\" ON \"payload\".\"quotes_lines\" USING btree (\"_order\");",
      "CREATE INDEX \"quotes_lines_parent_id_idx\" ON \"payload\".\"quotes_lines\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"quotes_lines_parent_uuid_idx\" ON \"payload\".\"quotes_lines\" USING btree (\"_parent_id\",\"_uuid\");",
      "CREATE INDEX \"payload_jobs_log_order_idx\" ON \"payload\".\"payload_jobs_log\" USING btree (\"_order\");",
      "CREATE INDEX \"payload_jobs_log_parent_id_idx\" ON \"payload\".\"payload_jobs_log\" USING btree (\"_parent_id\");",
      "CREATE UNIQUE INDEX \"payload_jobs_log_parent_uuid_idx\" ON \"payload\".\"payload_jobs_log\" USING btree (\"_parent_id\",\"_uuid\");"
    ],
    "tables": [
      {
        "name": "wishlists_items",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "product_id",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.wishlists_items",
        "knownIndexes": [
          "wishlists_items_order_idx",
          "wishlists_items_parent_id_idx"
        ],
        "mapping": "__payload_row_map_0",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_1"
      },
      {
        "name": "pages_blocks_bento",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "register",
          "heading",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.pages_blocks_bento",
        "knownIndexes": [
          "pages_blocks_bento_order_idx",
          "pages_blocks_bento_parent_id_idx",
          "pages_blocks_bento_path_idx"
        ],
        "mapping": "__payload_row_map_2",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_3"
      },
      {
        "name": "pages_blocks_bento_modules",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "module_id",
          "size",
          "dominant",
          "title",
          "body",
          "image_id",
          "action_label",
          "action_href",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [
          {
            "column": "_parent_id",
            "target": "payload.pages_blocks_bento"
          }
        ],
        "key": "payload.pages_blocks_bento_modules",
        "knownIndexes": [
          "pages_blocks_bento_modules_order_idx",
          "pages_blocks_bento_modules_parent_id_idx",
          "pages_blocks_bento_modules_image_idx"
        ],
        "mapping": "__payload_row_map_4",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_5"
      },
      {
        "name": "pages_blocks_content",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "heading",
          "body",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.pages_blocks_content",
        "knownIndexes": [
          "pages_blocks_content_order_idx",
          "pages_blocks_content_parent_id_idx",
          "pages_blocks_content_path_idx"
        ],
        "mapping": "__payload_row_map_6",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_7"
      },
      {
        "name": "pages_blocks_media_block",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "media_id",
          "caption",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.pages_blocks_media_block",
        "knownIndexes": [
          "pages_blocks_media_block_order_idx",
          "pages_blocks_media_block_parent_id_idx",
          "pages_blocks_media_block_path_idx",
          "pages_blocks_media_block_media_idx"
        ],
        "mapping": "__payload_row_map_8",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_9"
      },
      {
        "name": "pages_blocks_cta",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "heading",
          "body",
          "action_label",
          "action_href",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.pages_blocks_cta",
        "knownIndexes": [
          "pages_blocks_cta_order_idx",
          "pages_blocks_cta_parent_id_idx",
          "pages_blocks_cta_path_idx"
        ],
        "mapping": "__payload_row_map_10",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_11"
      },
      {
        "name": "pages_blocks_product_rail",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "heading",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.pages_blocks_product_rail",
        "knownIndexes": [
          "pages_blocks_product_rail_order_idx",
          "pages_blocks_product_rail_parent_id_idx",
          "pages_blocks_product_rail_path_idx"
        ],
        "mapping": "__payload_row_map_12",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_13"
      },
      {
        "name": "pages_blocks_model",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "heading",
          "model_id",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.pages_blocks_model",
        "knownIndexes": [
          "pages_blocks_model_order_idx",
          "pages_blocks_model_parent_id_idx",
          "pages_blocks_model_path_idx",
          "pages_blocks_model_model_idx"
        ],
        "mapping": "__payload_row_map_14",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_15"
      },
      {
        "name": "products_variants",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "title",
          "medusa_id",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.products_variants",
        "knownIndexes": [
          "products_variants_order_idx",
          "products_variants_parent_id_idx",
          "products_variants_medusa_id_idx"
        ],
        "mapping": "__payload_row_map_16",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_17"
      },
      {
        "name": "products_gallery",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "image_id",
          "material_key",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.products_gallery",
        "knownIndexes": [
          "products_gallery_order_idx",
          "products_gallery_parent_id_idx",
          "products_gallery_image_idx"
        ],
        "mapping": "__payload_row_map_18",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_19"
      },
      {
        "name": "products_material_mappings",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "option_value",
          "material_id",
          "slot",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.products_material_mappings",
        "knownIndexes": [
          "products_material_mappings_order_idx",
          "products_material_mappings_parent_id_idx",
          "products_material_mappings_material_idx"
        ],
        "mapping": "__payload_row_map_20",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_21"
      },
      {
        "name": "products_blocks_content",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "heading",
          "body",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.products_blocks_content",
        "knownIndexes": [
          "products_blocks_content_order_idx",
          "products_blocks_content_parent_id_idx",
          "products_blocks_content_path_idx"
        ],
        "mapping": "__payload_row_map_22",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_23"
      },
      {
        "name": "products_blocks_media_block",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "media_id",
          "caption",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.products_blocks_media_block",
        "knownIndexes": [
          "products_blocks_media_block_order_idx",
          "products_blocks_media_block_parent_id_idx",
          "products_blocks_media_block_path_idx",
          "products_blocks_media_block_media_idx"
        ],
        "mapping": "__payload_row_map_24",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_25"
      },
      {
        "name": "products_blocks_cta",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "heading",
          "body",
          "action_label",
          "action_href",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.products_blocks_cta",
        "knownIndexes": [
          "products_blocks_cta_order_idx",
          "products_blocks_cta_parent_id_idx",
          "products_blocks_cta_path_idx"
        ],
        "mapping": "__payload_row_map_26",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_27"
      },
      {
        "name": "products_blocks_model",
        "columns": [
          "_order",
          "_parent_id",
          "_path",
          "id",
          "heading",
          "model_id",
          "block_name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.products_blocks_model",
        "knownIndexes": [
          "products_blocks_model_order_idx",
          "products_blocks_model_parent_id_idx",
          "products_blocks_model_path_idx",
          "products_blocks_model_model_idx"
        ],
        "mapping": "__payload_row_map_28",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_29"
      },
      {
        "name": "spatial_models_material_slots",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.spatial_models_material_slots",
        "knownIndexes": [
          "spatial_models_material_slots_order_idx",
          "spatial_models_material_slots_parent_id_idx"
        ],
        "mapping": "__payload_row_map_30",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_31"
      },
      {
        "name": "spatial_models_animation_clips",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "name",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.spatial_models_animation_clips",
        "knownIndexes": [
          "spatial_models_animation_clips_order_idx",
          "spatial_models_animation_clips_parent_id_idx"
        ],
        "mapping": "__payload_row_map_32",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_33"
      },
      {
        "name": "room_projects_placements",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "product_id",
          "material_key",
          "x_mm",
          "y_mm",
          "rotation_deg",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.room_projects_placements",
        "knownIndexes": [
          "room_projects_placements_order_idx",
          "room_projects_placements_parent_id_idx",
          "room_projects_placements_product_idx"
        ],
        "mapping": "__payload_row_map_34",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_35"
      },
      {
        "name": "membership_plans_features",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "feature",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.membership_plans_features",
        "knownIndexes": [
          "membership_plans_features_order_idx",
          "membership_plans_features_parent_id_idx"
        ],
        "mapping": "__payload_row_map_36",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_37"
      },
      {
        "name": "showroom_rooms_tour",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "heading",
          "body",
          "image_id",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.showroom_rooms_tour",
        "knownIndexes": [
          "showroom_rooms_tour_order_idx",
          "showroom_rooms_tour_parent_id_idx",
          "showroom_rooms_tour_image_idx"
        ],
        "mapping": "__payload_row_map_38",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_39"
      },
      {
        "name": "quotes_lines",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "title",
          "variant_id",
          "quantity",
          "unit_price",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.quotes_lines",
        "knownIndexes": [
          "quotes_lines_order_idx",
          "quotes_lines_parent_id_idx"
        ],
        "mapping": "__payload_row_map_40",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_41"
      },
      {
        "name": "payload_jobs_log",
        "columns": [
          "_order",
          "_parent_id",
          "id",
          "executed_at",
          "completed_at",
          "task_slug",
          "task_i_d",
          "input",
          "output",
          "state",
          "error",
          "parent_task_slug",
          "parent_task_i_d",
          "_uuid"
        ],
        "conversion": {
          "newType": "serial",
          "oldType": "varchar"
        },
        "foreignKeys": [],
        "key": "payload.payload_jobs_log",
        "knownIndexes": [
          "payload_jobs_log_order_idx",
          "payload_jobs_log_parent_id_idx"
        ],
        "mapping": "__payload_row_map_42",
        "schema": "payload",
        "serialColumns": [
          "id"
        ],
        "temporary": "__payload_rows_43"
      }
    ]
  } satisfies Parameters<typeof migrateSQLRowIDs>[0]['plan'];

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await migrateSQLRowIDs({ db, plan });
}

export async function down(): Promise<void> {
  throw new Error('Restore a pre-upgrade backup. Public row IDs can now repeat across different parents.');
}
