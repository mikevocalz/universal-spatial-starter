import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204020409 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "ticketing_venue" drop constraint if exists "ticketing_venue_business_id_name_unique";`);
    this.addSql(`alter table if exists "ticketing_ticket_type" drop constraint if exists "ticketing_ticket_type_product_variant_id_unique";`);
    this.addSql(`alter table if exists "ticketing_section" drop constraint if exists "ticketing_section_venue_id_name_unique";`);
    this.addSql(`alter table if exists "ticketing_seat" drop constraint if exists "ticketing_seat_section_id_row_label_seat_number_unique";`);
    this.addSql(`alter table if exists "ticketing_refund" drop constraint if exists "ticketing_refund_provider_refund_id_unique";`);
    this.addSql(`alter table if exists "ticketing_promoter" drop constraint if exists "ticketing_promoter_business_id_tracking_code_unique";`);
    this.addSql(`alter table if exists "ticketing_payment" drop constraint if exists "ticketing_payment_hold_id_unique";`);
    this.addSql(`alter table if exists "ticketing_event" drop constraint if exists "ticketing_event_product_id_unique";`);
    this.addSql(`alter table if exists "ticketing_delivery" drop constraint if exists "ticketing_delivery_hold_id_unique";`);
    this.addSql(`alter table if exists "ticketing_credential" drop constraint if exists "ticketing_credential_reservation_id_unique";`);
    this.addSql(`alter table if exists "ticketing_add_on" drop constraint if exists "ticketing_add_on_event_id_product_variant_id_unique";`);
    this.addSql(`create table if not exists "ticketing_add_on" ("id" text not null, "business_id" text not null, "event_id" text not null, "product_variant_id" text not null, "kind" text check ("kind" in ('parking', 'coat_check', 'merchandise', 'food_and_beverage')) not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_add_on_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_add_on_deleted_at" ON "ticketing_add_on" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_add_on_event_id_product_variant_id_unique" ON "ticketing_add_on" ("event_id", "product_variant_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_credential" ("id" text not null, "business_id" text not null, "reservation_id" text not null, "session_id" text not null, "order_id" text not null, "admits" integer not null, "status" text check ("status" in ('active', 'admitted', 'revoked')) not null, "admitted_at" timestamptz null, "admitted_by" text null, "revoked_at" timestamptz null, "revoke_reason" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_credential_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_credential_deleted_at" ON "ticketing_credential" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_credential_order_id" ON "ticketing_credential" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_credential_reservation_id_unique" ON "ticketing_credential" ("reservation_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_credential_session_id_status" ON "ticketing_credential" ("session_id", "status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_delivery" ("id" text not null, "business_id" text not null, "hold_id" text not null, "order_id" text not null, "email" text null, "status" text check ("status" in ('pending', 'sent', 'failed')) not null, "attempts" integer not null default 0, "last_error" text null, "sent_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_delivery_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_delivery_hold_id_unique" ON "ticketing_delivery" ("hold_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_delivery_deleted_at" ON "ticketing_delivery" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_delivery_status" ON "ticketing_delivery" ("status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_event" ("id" text not null, "business_id" text not null, "venue_id" text not null, "product_id" text not null, "title" text not null, "kind" text check ("kind" in ('collection_launch', 'exhibition', 'private_showcase', 'vip_evening', 'workshop')) not null, "status" text check ("status" in ('draft', 'on_sale', 'closed')) not null default 'draft', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_event_product_id_unique" ON "ticketing_event" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_event_deleted_at" ON "ticketing_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_event_business_id" ON "ticketing_event" ("business_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_event_venue_id" ON "ticketing_event" ("venue_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_hold" ("id" text not null, "business_id" text not null, "session_id" text not null, "channel" text check ("channel" in ('online', 'box_office')) not null, "status" text check ("status" in ('held', 'confirmed', 'released', 'expired')) not null, "expires_at" timestamptz not null, "cart_id" text null, "order_id" text null, "staff_user_id" text null, "stock_location_id" text null, "currency_code" text not null, "amount_minor" integer not null, "email" text null, "promoter_id" text null, "add_ons" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_hold_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_hold_deleted_at" ON "ticketing_hold" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_hold_business_id_status" ON "ticketing_hold" ("business_id", "status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_hold_cart_id" ON "ticketing_hold" ("cart_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_hold_order_id" ON "ticketing_hold" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_hold_status_expires_at" ON "ticketing_hold" ("status", "expires_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_hold_promoter_id" ON "ticketing_hold" ("promoter_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_payment" ("id" text not null, "business_id" text not null, "hold_id" text not null, "provider" text check ("provider" in ('square', 'medusa')) not null, "provider_payment_id" text not null, "amount_minor" integer not null, "currency_code" text not null, "refunded_minor" integer not null default 0, "order_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_payment_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_payment_hold_id_unique" ON "ticketing_payment" ("hold_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_payment_deleted_at" ON "ticketing_payment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_payment_provider_provider_payment_id" ON "ticketing_payment" ("provider", "provider_payment_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_payment_order_id" ON "ticketing_payment" ("order_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_promoter" ("id" text not null, "business_id" text not null, "name" text not null, "contact_email" text null, "tracking_code" text not null, "commission_bps" integer null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_promoter_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_promoter_deleted_at" ON "ticketing_promoter" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_promoter_business_id_tracking_code_unique" ON "ticketing_promoter" ("business_id", "tracking_code") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_refund" ("id" text not null, "business_id" text not null, "payment_id" text not null, "provider_refund_id" text not null, "amount_minor" integer not null, "credential_ids" jsonb not null, "staff_user_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_refund_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_refund_provider_refund_id_unique" ON "ticketing_refund" ("provider_refund_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_refund_deleted_at" ON "ticketing_refund" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_refund_payment_id" ON "ticketing_refund" ("payment_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_reservation" ("id" text not null, "business_id" text not null, "hold_id" text not null, "session_id" text not null, "ticket_type_id" text not null, "seat_id" text null, "people" integer not null, "unit_amount_minor" integer not null, "status" text check ("status" in ('held', 'sold', 'released', 'refunded')) not null, "restocked" boolean not null default true, "upgrade_of_reservation_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_reservation_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_reservation_deleted_at" ON "ticketing_reservation" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_reservation_hold_id" ON "ticketing_reservation" ("hold_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_reservation_session_id_ticket_type_id_status" ON "ticketing_reservation" ("session_id", "ticket_type_id", "status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_seat" ("id" text not null, "business_id" text not null, "section_id" text not null, "row_label" text not null, "seat_number" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_seat_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_seat_deleted_at" ON "ticketing_seat" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_seat_section_id_row_label_seat_number_unique" ON "ticketing_seat" ("section_id", "row_label", "seat_number") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_section" ("id" text not null, "business_id" text not null, "venue_id" text not null, "name" text not null, "kind" text check ("kind" in ('general_admission', 'reserved')) not null, "capacity" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_section_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_section_deleted_at" ON "ticketing_section" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_section_venue_id_name_unique" ON "ticketing_section" ("venue_id", "name") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_section_business_id" ON "ticketing_section" ("business_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_session" ("id" text not null, "business_id" text not null, "event_id" text not null, "starts_at" timestamptz not null, "ends_at" timestamptz not null, "capacity" integer not null, "sales_close_at" timestamptz null, "status" text check ("status" in ('scheduled', 'cancelled')) not null default 'scheduled', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_session_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_session_deleted_at" ON "ticketing_session" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_session_event_id_starts_at" ON "ticketing_session" ("event_id", "starts_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_session_business_id" ON "ticketing_session" ("business_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_ticket_type" ("id" text not null, "business_id" text not null, "session_id" text not null, "section_id" text not null, "product_variant_id" text not null, "name" text not null, "kind" text check ("kind" in ('general_admission', 'vip', 'comp', 'group')) not null, "admits" integer not null default 1, "allotment" integer not null, "refund_policy" text check ("refund_policy" in ('restock', 'no_restock', 'non_refundable')) not null default 'restock', "upgrade_to" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_ticket_type_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_ticket_type_product_variant_id_unique" ON "ticketing_ticket_type" ("product_variant_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_ticket_type_deleted_at" ON "ticketing_ticket_type" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_ticket_type_session_id" ON "ticketing_ticket_type" ("session_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_ticket_type_business_id" ON "ticketing_ticket_type" ("business_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ticketing_venue" ("id" text not null, "business_id" text not null, "name" text not null, "address" text null, "time_zone" text not null, "stock_location_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ticketing_venue_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_venue_deleted_at" ON "ticketing_venue" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ticketing_venue_business_id" ON "ticketing_venue" ("business_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ticketing_venue_business_id_name_unique" ON "ticketing_venue" ("business_id", "name") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "ticketing_add_on" cascade;`);

    this.addSql(`drop table if exists "ticketing_credential" cascade;`);

    this.addSql(`drop table if exists "ticketing_delivery" cascade;`);

    this.addSql(`drop table if exists "ticketing_event" cascade;`);

    this.addSql(`drop table if exists "ticketing_hold" cascade;`);

    this.addSql(`drop table if exists "ticketing_payment" cascade;`);

    this.addSql(`drop table if exists "ticketing_promoter" cascade;`);

    this.addSql(`drop table if exists "ticketing_refund" cascade;`);

    this.addSql(`drop table if exists "ticketing_reservation" cascade;`);

    this.addSql(`drop table if exists "ticketing_seat" cascade;`);

    this.addSql(`drop table if exists "ticketing_section" cascade;`);

    this.addSql(`drop table if exists "ticketing_session" cascade;`);

    this.addSql(`drop table if exists "ticketing_ticket_type" cascade;`);

    this.addSql(`drop table if exists "ticketing_venue" cascade;`);
  }

}
