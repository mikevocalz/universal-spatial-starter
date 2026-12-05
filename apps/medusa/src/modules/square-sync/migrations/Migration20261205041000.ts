import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261205041000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "square_customer_map" add column "booking_customer_id" text null, add column "booking_consent_ref" text null, add column "booking_consent_expires_at" timestamptz null;`)
    this.addSql(`alter table "square_customer_map" add constraint "square_customer_map_booking_consent_complete" check ((booking_customer_id IS NULL AND booking_consent_ref IS NULL AND booking_consent_expires_at IS NULL) OR (booking_customer_id IS NOT NULL AND btrim(booking_customer_id) <> '' AND booking_consent_ref IS NOT NULL AND btrim(booking_consent_ref) <> '' AND booking_consent_expires_at IS NOT NULL));`)
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_customer_map_binding_id_booking_customer_id_unique" ON "square_customer_map" ("binding_id", "booking_customer_id") WHERE booking_customer_id IS NOT NULL AND deleted_at IS NULL;`)
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_customer_map_booking_consent_ref_unique" ON "square_customer_map" ("booking_consent_ref") WHERE booking_consent_ref IS NOT NULL AND deleted_at IS NULL;`)
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "square_customer_map" drop constraint if exists "square_customer_map_booking_consent_complete";`)
    this.addSql(`alter table "square_customer_map" drop column if exists "booking_customer_id", drop column if exists "booking_consent_ref", drop column if exists "booking_consent_expires_at";`)
  }
}
