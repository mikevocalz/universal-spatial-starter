// Studio+: the `premium` flag on materials (Studio+ finishes) and on
// showroom rooms (premium immersive presentations, with its version column),
// and a room project's saved lighting setting. Generated with
// `payload migrate:create` against Postgres 18, then cut to these columns:
// the snapshot this run diffed against predates the room layout, showroom
// and inbox migrations, so the raw output re-created their tables too.
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "payload"."enum_room_projects_lighting_preset" AS ENUM('warm', 'neutral', 'cool');
  ALTER TABLE "payload"."materials" ADD COLUMN "premium" boolean DEFAULT false;
  ALTER TABLE "payload"."room_projects" ADD COLUMN "lighting_preset" "payload"."enum_room_projects_lighting_preset";
  ALTER TABLE "payload"."room_projects" ADD COLUMN "lighting_hour" numeric;
  ALTER TABLE "payload"."showroom_rooms" ADD COLUMN "premium" boolean DEFAULT false;
  ALTER TABLE "payload"."_showroom_rooms_v" ADD COLUMN "version_premium" boolean DEFAULT false;
  CREATE INDEX "materials_premium_idx" ON "payload"."materials" USING btree ("premium");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX "payload"."materials_premium_idx";
  ALTER TABLE "payload"."_showroom_rooms_v" DROP COLUMN "version_premium";
  ALTER TABLE "payload"."showroom_rooms" DROP COLUMN "premium";
  ALTER TABLE "payload"."room_projects" DROP COLUMN "lighting_hour";
  ALTER TABLE "payload"."room_projects" DROP COLUMN "lighting_preset";
  ALTER TABLE "payload"."materials" DROP COLUMN "premium";
  DROP TYPE "payload"."enum_room_projects_lighting_preset";`)
}
