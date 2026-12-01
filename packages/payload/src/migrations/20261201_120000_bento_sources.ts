// Bento sources: a module row can be filled from a store read path instead of
// its own photograph and copy (packages/ui/bento/rules.ts BENTO_SOURCES). Adds
// `source` (default 'editorial', so every saved row keeps drawing as before),
// `source_position` for the showroom sources, `product_id` for the product
// source, and `compact_order` (the phone position; unset keeps the row
// order), on the page table and its versions table. Additive only: the image
// column was already nullable (pages have drafts), so no constraint changes.
// Written by hand against the W9 snapshot; the .json beside it is that
// snapshot with these columns added, so the next migrate:create diffs cleanly.
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "payload"."enum_pages_blocks_bento_modules_source" AS ENUM('editorial', 'room-latest', 'room-latest-piece', 'rooms', 'consultation-booked', 'consultation-open', 'showroom-room', 'showroom-piece', 'showroom-premium', 'product', 'order-current', 'saved', 'membership', 'studio-plus-join');
  CREATE TYPE "payload"."enum__pages_v_blocks_bento_modules_source" AS ENUM('editorial', 'room-latest', 'room-latest-piece', 'rooms', 'consultation-booked', 'consultation-open', 'showroom-room', 'showroom-piece', 'showroom-premium', 'product', 'order-current', 'saved', 'membership', 'studio-plus-join');
  ALTER TABLE "payload"."pages_blocks_bento_modules" ADD COLUMN "source" "payload"."enum_pages_blocks_bento_modules_source" DEFAULT 'editorial';
  ALTER TABLE "payload"."pages_blocks_bento_modules" ADD COLUMN "source_position" numeric;
  ALTER TABLE "payload"."pages_blocks_bento_modules" ADD COLUMN "compact_order" numeric;
  ALTER TABLE "payload"."pages_blocks_bento_modules" ADD COLUMN "product_id" integer;
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" ADD COLUMN "source" "payload"."enum__pages_v_blocks_bento_modules_source" DEFAULT 'editorial';
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" ADD COLUMN "source_position" numeric;
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" ADD COLUMN "compact_order" numeric;
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" ADD COLUMN "product_id" integer;
  ALTER TABLE "payload"."pages_blocks_bento_modules" ADD CONSTRAINT "pages_blocks_bento_modules_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "payload"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" ADD CONSTRAINT "_pages_v_blocks_bento_modules_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "payload"."products"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_blocks_bento_modules_product_idx" ON "payload"."pages_blocks_bento_modules" USING btree ("product_id");
  CREATE INDEX "_pages_v_blocks_bento_modules_product_idx" ON "payload"."_pages_v_blocks_bento_modules" USING btree ("product_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX "payload"."_pages_v_blocks_bento_modules_product_idx";
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" DROP CONSTRAINT "_pages_v_blocks_bento_modules_product_id_products_id_fk";
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" DROP COLUMN "product_id";
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" DROP COLUMN "source_position";
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" DROP COLUMN "compact_order";
  ALTER TABLE "payload"."_pages_v_blocks_bento_modules" DROP COLUMN "source";
  DROP TYPE "payload"."enum__pages_v_blocks_bento_modules_source";
  DROP INDEX "payload"."pages_blocks_bento_modules_product_idx";
  ALTER TABLE "payload"."pages_blocks_bento_modules" DROP CONSTRAINT "pages_blocks_bento_modules_product_id_products_id_fk";
  ALTER TABLE "payload"."pages_blocks_bento_modules" DROP COLUMN "product_id";
  ALTER TABLE "payload"."pages_blocks_bento_modules" DROP COLUMN "source_position";
  ALTER TABLE "payload"."pages_blocks_bento_modules" DROP COLUMN "compact_order";
  ALTER TABLE "payload"."pages_blocks_bento_modules" DROP COLUMN "source";
  DROP TYPE "payload"."enum_pages_blocks_bento_modules_source";`)
}
