import { Migration } from "@medusajs/framework/mikro-orm/migrations"

/** Compare-and-set token for changes to a confirmed delivery window. */
export class Migration20261205114800 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "delivery_booking" add column "schedule_revision" integer not null default 0;`)
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "delivery_booking" drop column "schedule_revision";`)
  }
}
