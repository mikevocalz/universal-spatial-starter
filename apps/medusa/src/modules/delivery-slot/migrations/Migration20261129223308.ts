import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261129223308 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "delivery_booking" ("id" text not null, "window_id" text not null, "slot_date" text not null, "cart_id" text not null, "order_id" text null, "status" text check ("status" in ('held', 'confirmed', 'released')) not null, "expires_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_booking_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_booking_deleted_at" ON "delivery_booking" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_booking_window_id_slot_date" ON "delivery_booking" ("window_id", "slot_date") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_booking_cart_id" ON "delivery_booking" ("cart_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_window" ("id" text not null, "zone_id" text not null, "label" text not null, "start_hour" integer not null, "end_hour" integer not null, "capacity" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_window_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_window_zone_id" ON "delivery_window" ("zone_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_window_deleted_at" ON "delivery_window" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_zone" ("id" text not null, "name" text not null, "postal_prefixes" jsonb not null, "weekdays" jsonb not null, "lead_days" integer not null, "horizon_days" integer not null, "hold_minutes" integer not null, "time_zone" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_zone_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_zone_deleted_at" ON "delivery_zone" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "delivery_booking" cascade;`);

    this.addSql(`drop table if exists "delivery_window" cascade;`);

    this.addSql(`drop table if exists "delivery_zone" cascade;`);
  }

}
