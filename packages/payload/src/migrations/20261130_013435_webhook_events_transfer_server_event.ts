// webhook-events (created by 20261129_230636_commerce_stripe): the `unknown`
// environment for a RevenueCat TRANSFER that does not say, and `server_event`,
// the analytics event reconcile sends when it processes a failed row
// (docs/adr/0016).
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "payload"."enum_webhook_events_environment" ADD VALUE 'unknown';
  ALTER TABLE "payload"."webhook_events" ADD COLUMN "server_event" jsonb;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // The old enum cannot hold `unknown`. Those rows are only idempotency
  // records for TRANSFERs, and a re-delivered TRANSFER syncs again safely.
  await db.execute(sql`
   DELETE FROM "payload"."webhook_events" WHERE "environment" = 'unknown';
  ALTER TABLE "payload"."webhook_events" ALTER COLUMN "environment" SET DATA TYPE text;
  DROP TYPE "payload"."enum_webhook_events_environment";
  CREATE TYPE "payload"."enum_webhook_events_environment" AS ENUM('test', 'live', 'sandbox', 'production');
  ALTER TABLE "payload"."webhook_events" ALTER COLUMN "environment" SET DATA TYPE "payload"."enum_webhook_events_environment" USING "environment"::"payload"."enum_webhook_events_environment";
  ALTER TABLE "payload"."webhook_events" DROP COLUMN "server_event";`)
}
