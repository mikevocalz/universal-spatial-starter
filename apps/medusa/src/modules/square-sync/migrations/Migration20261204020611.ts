import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204020611 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "square_register_session" drop constraint if exists "square_register_session_binding_id_idempotency_key_unique";`);
    this.addSql(`alter table if exists "square_register_session" drop constraint if exists "square_register_session_binding_id_square_location_id_register_id_unique";`);
    this.addSql(`alter table if exists "square_pos_staff" drop constraint if exists "square_pos_staff_organization_id_user_id_unique";`);
    this.addSql(`alter table if exists "square_pos_refund" drop constraint if exists "square_pos_refund_binding_id_idempotency_key_unique";`);
    this.addSql(`alter table if exists "square_pos_payment" drop constraint if exists "square_pos_payment_binding_id_square_payment_id_unique";`);
    this.addSql(`alter table if exists "square_pos_payment" drop constraint if exists "square_pos_payment_checkout_id_position_unique";`);
    this.addSql(`alter table if exists "square_pos_checkout" drop constraint if exists "square_pos_checkout_cart_id_unique";`);
    this.addSql(`alter table if exists "square_pos_checkout" drop constraint if exists "square_pos_checkout_binding_id_idempotency_key_unique";`);
    this.addSql(`alter table if exists "square_pos_cart" drop constraint if exists "square_pos_cart_cart_id_unique";`);
    this.addSql(`alter table if exists "square_object_map" drop constraint if exists "square_object_map_binding_id_kind_medusa_id_unique";`);
    this.addSql(`alter table if exists "square_object_map" drop constraint if exists "square_object_map_binding_id_kind_square_object_id_unique";`);
    this.addSql(`alter table if exists "square_cash_movement" drop constraint if exists "square_cash_movement_binding_id_idempotency_key_unique";`);
    this.addSql(`create table if not exists "square_audit_event" ("id" text not null, "binding_id" text null, "actor" text not null, "action" text not null, "subject" text null, "detail" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_audit_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_audit_event_deleted_at" ON "square_audit_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_audit_event_binding_id_created_at" ON "square_audit_event" ("binding_id", "created_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_cash_movement" ("id" text not null, "binding_id" text not null, "session_id" text not null, "type" text check ("type" in ('paid_in', 'paid_out', 'cash_sale', 'change_given', 'cash_refund')) not null, "amount_minor" integer not null, "reason" text null, "checkout_id" text null, "idempotency_key" text not null, "created_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_cash_movement_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_cash_movement_deleted_at" ON "square_cash_movement" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_cash_movement_binding_id_idempotency_key_unique" ON "square_cash_movement" ("binding_id", "idempotency_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_cash_movement_session_id" ON "square_cash_movement" ("session_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_object_map" ("id" text not null, "binding_id" text not null, "kind" text check ("kind" in ('item', 'category', 'modifier_list')) not null, "square_object_id" text not null, "square_version" text not null, "medusa_id" text null, "name" text null, "detail" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_object_map_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_object_map_deleted_at" ON "square_object_map" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_object_map_binding_id_kind_square_object_id_unique" ON "square_object_map" ("binding_id", "kind", "square_object_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_object_map_binding_id_kind_medusa_id_unique" ON "square_object_map" ("binding_id", "kind", "medusa_id") WHERE medusa_id IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_pos_cart" ("id" text not null, "binding_id" text not null, "cart_id" text not null, "square_location_id" text not null, "square_customer_id" text null, "created_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_pos_cart_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_pos_cart_deleted_at" ON "square_pos_cart" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_pos_cart_cart_id_unique" ON "square_pos_cart" ("cart_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_pos_cart_binding_id_square_location_id" ON "square_pos_cart" ("binding_id", "square_location_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_pos_checkout" ("id" text not null, "binding_id" text not null, "cart_id" text not null, "square_location_id" text not null, "register_id" text null, "register_session_id" text null, "idempotency_key" text not null, "request_hash" text not null, "mode" text check ("mode" in ('direct', 'terminal', 'mobile_payments_sdk')) not null, "status" text check ("status" in ('creating', 'awaiting_payment', 'paid', 'completed', 'failed', 'canceled', 'partially_refunded', 'refunded')) not null, "currency" text not null, "total_minor" integer not null, "tax_minor" integer not null, "discount_minor" integer not null, "refunded_minor" integer not null default 0, "square_order_id" text null, "square_order_version" integer null, "terminal_checkout_id" text null, "medusa_order_id" text null, "failure_code" text null, "square_customer_id" text null, "note" text null, "created_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_pos_checkout_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_pos_checkout_deleted_at" ON "square_pos_checkout" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_pos_checkout_binding_id_idempotency_key_unique" ON "square_pos_checkout" ("binding_id", "idempotency_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_pos_checkout_cart_id_unique" ON "square_pos_checkout" ("cart_id") WHERE status NOT IN ('failed', 'canceled') AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_pos_checkout_binding_id_square_location_id_created_at" ON "square_pos_checkout" ("binding_id", "square_location_id", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_pos_checkout_status_updated_at" ON "square_pos_checkout" ("status", "updated_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_pos_payment" ("id" text not null, "binding_id" text not null, "checkout_id" text not null, "position" integer not null, "tender_type" text check ("tender_type" in ('card', 'gift_card', 'cash', 'terminal', 'mobile_payments_sdk')) not null, "amount_minor" integer not null, "status" text check ("status" in ('pending', 'approved', 'completed', 'canceled', 'failed')) not null, "square_payment_id" text null, "amount_tendered_minor" integer null, "change_minor" integer null, "card_brand" text null, "last_4" text null, "receipt_url" text null, "failure_code" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_pos_payment_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_pos_payment_deleted_at" ON "square_pos_payment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_pos_payment_checkout_id_position_unique" ON "square_pos_payment" ("checkout_id", "position") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_pos_payment_binding_id_square_payment_id_unique" ON "square_pos_payment" ("binding_id", "square_payment_id") WHERE square_payment_id IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_pos_refund" ("id" text not null, "binding_id" text not null, "checkout_id" text not null, "payment_row_id" text not null, "square_payment_id" text not null, "idempotency_key" text not null, "amount_minor" integer not null, "status" text check ("status" in ('pending', 'completed', 'rejected', 'failed')) not null, "square_refund_id" text null, "reason" text not null, "medusa_recorded" boolean not null default false, "created_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_pos_refund_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_pos_refund_deleted_at" ON "square_pos_refund" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_pos_refund_binding_id_idempotency_key_unique" ON "square_pos_refund" ("binding_id", "idempotency_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_pos_refund_checkout_id" ON "square_pos_refund" ("checkout_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_pos_staff" ("id" text not null, "organization_id" text not null, "user_id" text not null, "role" text check ("role" in ('manager', 'cashier', 'viewer')) not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_pos_staff_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_pos_staff_deleted_at" ON "square_pos_staff" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_pos_staff_organization_id_user_id_unique" ON "square_pos_staff" ("organization_id", "user_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "square_register_session" ("id" text not null, "binding_id" text not null, "square_location_id" text not null, "register_id" text not null, "status" text check ("status" in ('open', 'closed')) not null, "currency" text not null, "opening_float_minor" integer not null, "counted_cash_minor" integer null, "expected_cash_minor" integer null, "idempotency_key" text not null, "opened_by" text not null, "opened_at" timestamptz not null, "closed_by" text null, "closed_at" timestamptz null, "note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "square_register_session_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_square_register_session_deleted_at" ON "square_register_session" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_register_session_binding_id_square_location_id_register_id_unique" ON "square_register_session" ("binding_id", "square_location_id", "register_id") WHERE status = 'open' AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_register_session_binding_id_idempotency_key_unique" ON "square_register_session" ("binding_id", "idempotency_key") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "square_variation_map" drop constraint if exists "square_variation_map_source_check";`);

    this.addSql(`alter table if exists "square_binding" add column if not exists "catalog_source" text check ("catalog_source" in ('medusa', 'square', 'none')) not null default 'square', add column if not exists "customers_mode" text check ("customers_mode" in ('link_by_email', 'none')) not null default 'link_by_email', add column if not exists "orders_mode" text check ("orders_mode" in ('import', 'none')) not null default 'import';`);

    this.addSql(`alter table if exists "square_external_order" add column if not exists "tax_minor" integer null, add column if not exists "discount_minor" integer null, add column if not exists "medusa_order_id" text null;`);

    this.addSql(`alter table if exists "square_location_map" add column if not exists "region_id" text null, add column if not exists "sales_channel_id" text null;`);

    this.addSql(`alter table if exists "square_variation_map" add constraint "square_variation_map_source_check" check("source" in ('sku_match', 'manual', 'medusa_export'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "square_audit_event" cascade;`);

    this.addSql(`drop table if exists "square_cash_movement" cascade;`);

    this.addSql(`drop table if exists "square_object_map" cascade;`);

    this.addSql(`drop table if exists "square_pos_cart" cascade;`);

    this.addSql(`drop table if exists "square_pos_checkout" cascade;`);

    this.addSql(`drop table if exists "square_pos_payment" cascade;`);

    this.addSql(`drop table if exists "square_pos_refund" cascade;`);

    this.addSql(`drop table if exists "square_pos_staff" cascade;`);

    this.addSql(`drop table if exists "square_register_session" cascade;`);

    this.addSql(`alter table if exists "square_variation_map" drop constraint if exists "square_variation_map_source_check";`);

    this.addSql(`alter table if exists "square_binding" drop column if exists "catalog_source", drop column if exists "customers_mode", drop column if exists "orders_mode";`);

    this.addSql(`alter table if exists "square_external_order" drop column if exists "tax_minor", drop column if exists "discount_minor", drop column if exists "medusa_order_id";`);

    this.addSql(`alter table if exists "square_location_map" drop column if exists "region_id", drop column if exists "sales_channel_id";`);

    this.addSql(`alter table if exists "square_variation_map" add constraint "square_variation_map_source_check" check("source" in ('sku_match', 'manual'));`);
  }

}
