import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204181547 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "delivery_event" drop constraint if exists "delivery_event_event_id_unique";`);
    this.addSql(`alter table if exists "delivery_dispatch" drop constraint if exists "delivery_dispatch_order_id_shipping_method_id_unique";`);
    this.addSql(`create table if not exists "delivery_dispatch" ("id" text not null, "order_id" text not null, "shipping_method_id" text not null, "provider" text check ("provider" in ('own-driver')) not null, "state" text check ("state" in ('awaiting_assignment', 'assigned', 'picked_up', 'delivered', 'cancelled')) not null, "location_id" text null, "time_zone" text null, "fulfillment_id" text null, "driver_id" text null, "last_error" text null, "last_event_at" timestamptz null, "proof" jsonb null, "cancelled_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_dispatch_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_dispatch_deleted_at" ON "delivery_dispatch" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_delivery_dispatch_order_id_shipping_method_id_unique" ON "delivery_dispatch" ("order_id", "shipping_method_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_dispatch_state" ON "delivery_dispatch" ("state") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_dispatch_driver_id_state" ON "delivery_dispatch" ("driver_id", "state") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_driver" ("id" text not null, "name" text not null, "active" boolean not null default true, "location_id" text null, "max_open_jobs" integer not null default 4, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_driver_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_driver_deleted_at" ON "delivery_driver" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_event" ("id" text not null, "dispatch_id" text not null, "event_id" text not null, "status" text not null, "occurred_at" timestamptz not null, "applied" boolean not null default false, "note" text null, "actor_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_event_deleted_at" ON "delivery_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_delivery_event_event_id_unique" ON "delivery_event" ("event_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_event_dispatch_id" ON "delivery_event" ("dispatch_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "delivery_dispatch" cascade;`);

    this.addSql(`drop table if exists "delivery_driver" cascade;`);

    this.addSql(`drop table if exists "delivery_event" cascade;`);
  }

}
