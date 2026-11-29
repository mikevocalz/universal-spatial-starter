// Prompt 3 M2: the Medusa customer a user shops as (collections/Users.ts).
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."users" ADD COLUMN "medusa_customer_id" varchar;
  CREATE UNIQUE INDEX "users_medusa_customer_id_idx" ON "payload"."users" USING btree ("medusa_customer_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "payload"."users_medusa_customer_id_idx";
  ALTER TABLE "payload"."users" DROP COLUMN "medusa_customer_id";`)
}
