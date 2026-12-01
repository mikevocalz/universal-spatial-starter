// Hand-corrected: migrate:create diffed against the incomplete 20261201_120000
// snapshot and generated CREATEs for tables the chain already owns. The only
// genuine drift is the products bento module tables missing the source-bound
// columns that 20261201_120000 added to the pages tables. Same shape, same
// enum values; the .json beside it is the full correct snapshot.
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "payload"."enum_products_blocks_bento_modules_source" AS ENUM('editorial', 'room-latest', 'room-latest-piece', 'rooms', 'consultation-booked', 'consultation-open', 'showroom-room', 'showroom-piece', 'showroom-premium', 'product', 'order-current', 'saved', 'membership', 'studio-plus-join');
  CREATE TYPE "payload"."enum__products_v_blocks_bento_modules_source" AS ENUM('editorial', 'room-latest', 'room-latest-piece', 'rooms', 'consultation-booked', 'consultation-open', 'showroom-room', 'showroom-piece', 'showroom-premium', 'product', 'order-current', 'saved', 'membership', 'studio-plus-join');
  ALTER TABLE "payload"."products_blocks_bento_modules" ADD COLUMN "source" "payload"."enum_products_blocks_bento_modules_source" DEFAULT 'editorial';
  ALTER TABLE "payload"."products_blocks_bento_modules" ADD COLUMN "source_position" numeric;
  ALTER TABLE "payload"."products_blocks_bento_modules" ADD COLUMN "compact_order" numeric;
  ALTER TABLE "payload"."products_blocks_bento_modules" ADD COLUMN "product_id" integer;
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" ADD COLUMN "source" "payload"."enum__products_v_blocks_bento_modules_source" DEFAULT 'editorial';
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" ADD COLUMN "source_position" numeric;
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" ADD COLUMN "compact_order" numeric;
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" ADD COLUMN "product_id" integer;
  ALTER TABLE "payload"."products_blocks_bento_modules" ADD CONSTRAINT "products_blocks_bento_modules_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "payload"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" ADD CONSTRAINT "_products_v_blocks_bento_modules_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "payload"."products"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "products_blocks_bento_modules_product_idx" ON "payload"."products_blocks_bento_modules" USING btree ("product_id");
  CREATE INDEX "_products_v_blocks_bento_modules_product_idx" ON "payload"."_products_v_blocks_bento_modules" USING btree ("product_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX "payload"."_products_v_blocks_bento_modules_product_idx";
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" DROP CONSTRAINT "_products_v_blocks_bento_modules_product_id_products_id_fk";
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" DROP COLUMN "product_id";
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" DROP COLUMN "source_position";
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" DROP COLUMN "compact_order";
  ALTER TABLE "payload"."_products_v_blocks_bento_modules" DROP COLUMN "source";
  DROP TYPE "payload"."enum__products_v_blocks_bento_modules_source";
  DROP INDEX "payload"."products_blocks_bento_modules_product_idx";
  ALTER TABLE "payload"."products_blocks_bento_modules" DROP CONSTRAINT "products_blocks_bento_modules_product_id_products_id_fk";
  ALTER TABLE "payload"."products_blocks_bento_modules" DROP COLUMN "product_id";
  ALTER TABLE "payload"."products_blocks_bento_modules" DROP COLUMN "source_position";
  ALTER TABLE "payload"."products_blocks_bento_modules" DROP COLUMN "compact_order";
  ALTER TABLE "payload"."products_blocks_bento_modules" DROP COLUMN "source";
  DROP TYPE "payload"."enum_products_blocks_bento_modules_source";`)
}
