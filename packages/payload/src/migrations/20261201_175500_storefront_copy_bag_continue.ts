// The bag group's continue-shopping string landed in the copy seed after the
// storefront-copy migration; the dev lanes picked it up by push, so the
// column never entered the chain. Nullable like the original creation (the
// seed and admin always write it).
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload"."storefront_copy" ADD COLUMN "bag_continue_action" varchar;
  ALTER TABLE "payload"."_storefront_copy_v" ADD COLUMN "version_bag_continue_action" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload"."storefront_copy" DROP COLUMN "bag_continue_action";
  ALTER TABLE "payload"."_storefront_copy_v" DROP COLUMN "version_bag_continue_action";`)
}
