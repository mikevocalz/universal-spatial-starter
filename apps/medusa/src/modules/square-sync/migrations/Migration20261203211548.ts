import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261203211548 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "square_variation_map" drop constraint if exists "square_variation_map_binding_id_variant_id_unique";`);
    this.addSql(`alter table if exists "square_variation_map" drop constraint if exists "square_variation_map_binding_id_square_variation_id_unique";`);
    this.addSql(`alter table if exists "square_stock_watermark" drop constraint if exists "square_stock_watermark_binding_id_square_variation_id_square_location_id_unique";`);
    this.addSql(`alter table if exists "square_outbox" drop constraint if exists "square_outbox_idempotency_key_unique";`);
    this.addSql(`alter table if exists "square_location_map" drop constraint if exists "square_location_map_stock_location_id_unique";`);
    this.addSql(`alter table if exists "square_location_map" drop constraint if exists "square_location_map_binding_id_square_location_id_unique";`);
    this.addSql(`alter table if exists "square_inbox_event" drop constraint if exists "square_inbox_event_merchant_id_event_id_unique";`);
    this.addSql(`alter table if exists "square_external_refund" drop constraint if exists "square_external_refund_binding_id_refund_id_unique";`);
    this.addSql(`alter table if exists "square_external_payment" drop constraint if exists "square_external_payment_binding_id_payment_id_unique";`);
    this.addSql(`alter table if exists "square_external_order" drop constraint if exists "square_external_order_binding_id_square_order_id_unique";`);
    this.addSql(`alter table if exists "square_customer_map" drop constraint if exists "square_customer_map_binding_id_square_customer_id_unique";`);
    this.addSql(`alter table if exists "square_conflict" drop constraint if exists "square_conflict_binding_id_kind_subject_unique";`);
    this.addSql(`alter table if exists "square_binding" drop constraint if exists "square_binding_organization_id_unique";`);
    this.addSql(`alter table if exists "square_binding" drop constraint if exists "square_binding_merchant_id_unique";`);
    this.addSql(`create table if not exists "square_binding" ("id" text not null, "organization_id" text not null, "merchant_id" text not null, "environment" text check ("environment" in ('sandbox')) not null, "state" text check ("state" in ('active', 'disconnected')) not null, "connected_at" timestamptz not null, "disconnected_at" timestamptz null, "catalog_stale_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_binding_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_binding_deleted_at" ON "square_binding" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_binding_merchant_id_unique" ON "square_binding" ("merchant_id") WHERE state = 'active' AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_binding_organization_id_unique" ON "square_binding" ("organization_id") WHERE state = 'active' AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_conflict" ("id" text not null, "binding_id" text not null, "kind" text not null, "subject" text not null, "detail" jsonb not null, "status" text check ("status" in ('open', 'resolved')) not null, "occurrences" integer not null default 1, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_conflict_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_conflict_deleted_at" ON "square_conflict" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_conflict_binding_id_kind_subject_unique" ON "square_conflict" ("binding_id", "kind", "subject") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_customer_map" ("id" text not null, "binding_id" text not null, "square_customer_id" text not null, "square_version" text not null, "email_hash" text null, "customer_id" text null, "square_deleted" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_customer_map_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_customer_map_deleted_at" ON "square_customer_map" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_customer_map_binding_id_square_customer_id_unique" ON "square_customer_map" ("binding_id", "square_customer_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_external_order" ("id" text not null, "binding_id" text not null, "square_order_id" text not null, "square_version" text not null, "location_id" text null, "state" text not null, "square_customer_id" text null, "total_minor" integer null, "currency" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_external_order_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_external_order_deleted_at" ON "square_external_order" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_external_order_binding_id_square_order_id_unique" ON "square_external_order" ("binding_id", "square_order_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_external_payment" ("id" text not null, "binding_id" text not null, "payment_id" text not null, "square_order_id" text not null, "location_id" text null, "amount_minor" integer not null, "currency" text not null, "status" text not null, "source_updated_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_external_payment_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_external_payment_deleted_at" ON "square_external_payment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_external_payment_binding_id_payment_id_unique" ON "square_external_payment" ("binding_id", "payment_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_external_refund" ("id" text not null, "binding_id" text not null, "refund_id" text not null, "payment_id" text not null, "square_order_id" text null, "amount_minor" integer not null, "currency" text not null, "status" text not null, "source_updated_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_external_refund_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_external_refund_deleted_at" ON "square_external_refund" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_external_refund_binding_id_refund_id_unique" ON "square_external_refund" ("binding_id", "refund_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_inbox_event" ("id" text not null, "binding_id" text null, "merchant_id" text not null, "event_id" text not null, "event_type" text not null, "occurred_at" timestamptz not null, "payload" jsonb not null, "status" text check ("status" in ('pending', 'processed', 'ignored', 'conflict', 'failed')) not null, "status_reason" text null, "attempts" integer not null default 0, "duplicate_count" integer not null default 0, "processed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_inbox_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_inbox_event_deleted_at" ON "square_inbox_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_inbox_event_merchant_id_event_id_unique" ON "square_inbox_event" ("merchant_id", "event_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_inbox_event_status_occurred_at" ON "square_inbox_event" ("status", "occurred_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_location_map" ("id" text not null, "binding_id" text not null, "square_location_id" text not null, "stock_location_id" text not null, "inventory_direction" text check ("inventory_direction" in ('square_to_medusa', 'medusa_to_square', 'none')) not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_location_map_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_location_map_deleted_at" ON "square_location_map" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_location_map_binding_id_square_location_id_unique" ON "square_location_map" ("binding_id", "square_location_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_location_map_stock_location_id_unique" ON "square_location_map" ("stock_location_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_outbox" ("id" text not null, "binding_id" text not null, "kind" text check ("kind" in ('inventory_adjustment')) not null, "idempotency_key" text not null, "payload" jsonb not null, "status" text check ("status" in ('pending', 'sent', 'failed', 'cancelled')) not null, "attempts" integer not null default 0, "last_error" text null, "next_attempt_at" timestamptz null, "sent_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_outbox_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_outbox_deleted_at" ON "square_outbox" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_outbox_idempotency_key_unique" ON "square_outbox" ("idempotency_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_outbox_status_next_attempt_at" ON "square_outbox" ("status", "next_attempt_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_stock_watermark" ("id" text not null, "binding_id" text not null, "square_variation_id" text not null, "square_location_id" text not null, "calculated_at" timestamptz not null, "quantity" text not null, "event_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_stock_watermark_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_stock_watermark_deleted_at" ON "square_stock_watermark" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_stock_watermark_binding_id_square_variation_id_square_location_id_unique" ON "square_stock_watermark" ("binding_id", "square_variation_id", "square_location_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_variation_map" ("id" text not null, "binding_id" text not null, "square_item_id" text not null, "square_variation_id" text not null, "square_version" text not null, "sku" text null, "variant_id" text not null, "inventory_item_id" text null, "source" text check ("source" in ('sku_match', 'manual')) not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_variation_map_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_variation_map_deleted_at" ON "square_variation_map" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_variation_map_binding_id_square_variation_id_unique" ON "square_variation_map" ("binding_id", "square_variation_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_variation_map_binding_id_variant_id_unique" ON "square_variation_map" ("binding_id", "variant_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_variation_map_binding_id_inventory_item_id" ON "square_variation_map" ("binding_id", "inventory_item_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "square_binding" cascade;`);

    this.addSql(`drop table if exists "square_conflict" cascade;`);

    this.addSql(`drop table if exists "square_customer_map" cascade;`);

    this.addSql(`drop table if exists "square_external_order" cascade;`);

    this.addSql(`drop table if exists "square_external_payment" cascade;`);

    this.addSql(`drop table if exists "square_external_refund" cascade;`);

    this.addSql(`drop table if exists "square_inbox_event" cascade;`);

    this.addSql(`drop table if exists "square_location_map" cascade;`);

    this.addSql(`drop table if exists "square_outbox" cascade;`);

    this.addSql(`drop table if exists "square_stock_watermark" cascade;`);

    this.addSql(`drop table if exists "square_variation_map" cascade;`);
  }

}
