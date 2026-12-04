import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204002547 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "delivery_event" drop constraint if exists "delivery_event_provider_provider_event_id_unique";`);
    this.addSql(`alter table if exists "delivery_dispatch" drop constraint if exists "delivery_dispatch_order_id_shipping_method_id_unique";`);
    this.addSql(`create table if not exists "delivery_dispatch" ("id" text not null, "order_id" text not null, "shipping_method_id" text not null, "provider" text check ("provider" in ('uber-direct', 'own-driver')) not null, "state" text check ("state" in ('pending', 'dispatching', 'ambiguous', 'failed', 'awaiting_assignment', 'dispatched', 'picked_up', 'delivered', 'cancelled', 'returned')) not null, "location_id" text null, "quote_id" text null, "fee_minor" integer null, "currency_code" text not null, "provider_delivery_id" text null, "provider_status" text null, "courier_assigned" boolean not null default false, "tracking_url" text null, "fulfillment_id" text null, "driver_id" text null, "idempotency_key" text not null, "attempts" integer not null default 0, "first_attempt_at" timestamptz null, "last_error" text null, "last_event_at" timestamptz null, "cancel_fee_minor" integer null, "cancel_acknowledged_by" text null, "proof" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_dispatch_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_dispatch_deleted_at" ON "delivery_dispatch" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_delivery_dispatch_order_id_shipping_method_id_unique" ON "delivery_dispatch" ("order_id", "shipping_method_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_dispatch_provider_provider_delivery_id" ON "delivery_dispatch" ("provider", "provider_delivery_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_dispatch_state" ON "delivery_dispatch" ("state") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_driver" ("id" text not null, "name" text not null, "active" boolean not null default true, "location_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_driver_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_driver_deleted_at" ON "delivery_driver" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_event" ("id" text not null, "provider" text not null, "provider_event_id" text not null, "provider_delivery_id" text null, "dispatch_id" text null, "status" text not null, "occurred_at" timestamptz not null, "applied" boolean not null default false, "note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_event_deleted_at" ON "delivery_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_delivery_event_provider_provider_event_id_unique" ON "delivery_event" ("provider", "provider_event_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_event_dispatch_id" ON "delivery_event" ("dispatch_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_event_provider_delivery_id" ON "delivery_event" ("provider_delivery_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_quote" ("id" text not null, "cart_id" text not null, "provider" text not null, "quote_id" text not null, "fee_minor" integer not null, "currency_code" text not null, "expires_at" timestamptz not null, "eta_minutes" integer null, "location_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_quote_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_quote_deleted_at" ON "delivery_quote" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_quote_cart_id" ON "delivery_quote" ("cart_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "delivery_dispatch" cascade;`);

    this.addSql(`drop table if exists "delivery_driver" cascade;`);

    this.addSql(`drop table if exists "delivery_event" cascade;`);

    this.addSql(`drop table if exists "delivery_quote" cascade;`);
  }

}
