import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204001632 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "restaurant_menu_item" drop constraint if exists "restaurant_menu_item_product_id_unique";`);
    this.addSql(`alter table if exists "restaurant_location" drop constraint if exists "restaurant_location_stock_location_id_unique";`);
    this.addSql(`alter table if exists "kitchen_ticket_event" drop constraint if exists "kitchen_ticket_event_ticket_id_request_id_unique";`);
    this.addSql(`alter table if exists "kitchen_ticket" drop constraint if exists "kitchen_ticket_order_id_unique";`);
    this.addSql(`create table if not exists "kitchen_ticket" ("id" text not null, "order_id" text not null, "display_id" integer null, "customer_id" text null, "location_id" text not null, "fulfillment_mode" text check ("fulfillment_mode" in ('dine_in', 'takeout', 'pickup', 'curbside', 'delivery')) not null, "status" text check ("status" in ('received', 'accepted', 'preparing', 'ready', 'handed_off', 'rejected', 'cancelled')) not null, "version" integer not null default 0, "received_at" timestamptz not null, "promised_at" timestamptz null, "accepted_at" timestamptz null, "preparing_at" timestamptz null, "ready_at" timestamptz null, "handed_off_at" timestamptz null, "rejected_at" timestamptz null, "cancelled_at" timestamptz null, "reason" text null, "handoff_detail" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kitchen_ticket_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_kitchen_ticket_order_id_unique" ON "kitchen_ticket" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kitchen_ticket_deleted_at" ON "kitchen_ticket" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kitchen_ticket_location_id_status" ON "kitchen_ticket" ("location_id", "status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "kitchen_ticket_event" ("id" text not null, "ticket_id" text not null, "action" text not null, "from_status" text null, "to_status" text not null, "actor_id" text null, "request_id" text null, "notification_event" text null, "notified_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kitchen_ticket_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kitchen_ticket_event_deleted_at" ON "kitchen_ticket_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kitchen_ticket_event_ticket_id" ON "kitchen_ticket_event" ("ticket_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_kitchen_ticket_event_ticket_id_request_id_unique" ON "kitchen_ticket_event" ("ticket_id", "request_id") WHERE request_id IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "kitchen_ticket_item" ("id" text not null, "ticket_id" text not null, "line_item_id" text not null, "title" text not null, "quantity" integer not null, "modifiers" jsonb not null, "note" text null, "status" text check ("status" in ('active', 'rejected')) not null default 'active', "rejected_reason" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kitchen_ticket_item_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kitchen_ticket_item_ticket_id" ON "kitchen_ticket_item" ("ticket_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kitchen_ticket_item_deleted_at" ON "kitchen_ticket_item" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "restaurant_location" ("id" text not null, "stock_location_id" text not null, "name" text not null, "fulfillment_modes" jsonb not null, "accepting_orders" boolean not null default true, "default_prep_minutes" integer not null default 15, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "restaurant_location_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_restaurant_location_stock_location_id_unique" ON "restaurant_location" ("stock_location_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restaurant_location_deleted_at" ON "restaurant_location" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "restaurant_menu_item" ("id" text not null, "product_id" text not null, "prep_minutes" integer null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "restaurant_menu_item_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_restaurant_menu_item_product_id_unique" ON "restaurant_menu_item" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restaurant_menu_item_deleted_at" ON "restaurant_menu_item" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "restaurant_modifier" ("id" text not null, "group_id" text not null, "name" text not null, "prices" jsonb not null, "is_available" boolean not null default true, "sort_order" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "restaurant_modifier_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restaurant_modifier_group_id" ON "restaurant_modifier" ("group_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restaurant_modifier_deleted_at" ON "restaurant_modifier" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "restaurant_modifier_group" ("id" text not null, "product_id" text not null, "name" text not null, "min_select" integer not null default 0, "max_select" integer not null default 1, "sort_order" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "restaurant_modifier_group_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restaurant_modifier_group_product_id" ON "restaurant_modifier_group" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restaurant_modifier_group_deleted_at" ON "restaurant_modifier_group" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kitchen_ticket" cascade;`);

    this.addSql(`drop table if exists "kitchen_ticket_event" cascade;`);

    this.addSql(`drop table if exists "kitchen_ticket_item" cascade;`);

    this.addSql(`drop table if exists "restaurant_location" cascade;`);

    this.addSql(`drop table if exists "restaurant_menu_item" cascade;`);

    this.addSql(`drop table if exists "restaurant_modifier" cascade;`);

    this.addSql(`drop table if exists "restaurant_modifier_group" cascade;`);
  }

}
