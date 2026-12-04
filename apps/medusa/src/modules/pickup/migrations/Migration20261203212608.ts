import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261203212608 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "pickup_order" drop constraint if exists "pickup_order_order_id_unique";`);
    this.addSql(`create table if not exists "pickup_order" ("id" text not null, "order_id" text not null, "location_id" text not null, "mode" text check ("mode" in ('pickup', 'curbside')) not null, "status" text check ("status" in ('preparing', 'ready', 'arrived', 'collected', 'canceled')) not null default 'preparing', "vehicle" text null, "needs_transfer" boolean not null default false, "fulfillment_id" text null, "ready_at" timestamptz null, "arrived_at" timestamptz null, "collected_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "pickup_order_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_order_order_id_unique" ON "pickup_order" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_order_deleted_at" ON "pickup_order" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_order_location_id_status" ON "pickup_order" ("location_id", "status") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "pickup_order" cascade;`);
  }

}
