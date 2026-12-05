import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204001521 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "business_buyer" drop constraint if exists "business_buyer_customer_id_unique";`);
    this.addSql(`alter table if exists "business_account" drop constraint if exists "business_account_customer_group_id_unique";`);
    this.addSql(`alter table if exists "b2b_quote" drop constraint if exists "b2b_quote_draft_order_id_unique";`);
    this.addSql(`create table if not exists "b2b_quote" ("id" text not null, "draft_order_id" text not null, "account_id" text not null, "customer_id" text not null, "currency_code" text not null, "lines" jsonb not null, "agreed_subtotal" numeric not null, "payment_terms" text check ("payment_terms" in ('prepaid', 'net_15', 'net_30', 'net_60')) not null, "expires_at" timestamptz not null, "status" text check ("status" in ('issued', 'converted', 'withdrawn')) not null default 'issued', "issued_by" text not null, "order_id" text null, "po_number" text null, "accepted_by_customer_id" text null, "converted_at" timestamptz null, "raw_agreed_subtotal" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "b2b_quote_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_b2b_quote_draft_order_id_unique" ON "b2b_quote" ("draft_order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_b2b_quote_deleted_at" ON "b2b_quote" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_b2b_quote_account_id" ON "b2b_quote" ("account_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "business_account" ("id" text not null, "name" text not null, "customer_group_id" text not null, "status" text check ("status" in ('pending', 'approved', 'suspended')) not null default 'pending', "payment_terms" text check ("payment_terms" in ('prepaid', 'net_15', 'net_30', 'net_60')) not null default 'prepaid', "po_required" boolean not null default false, "approved_by" text null, "approved_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "business_account_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_business_account_customer_group_id_unique" ON "business_account" ("customer_group_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_business_account_deleted_at" ON "business_account" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "business_buyer" ("id" text not null, "account_id" text not null, "customer_id" text not null, "role" text check ("role" in ('buyer', 'approver', 'admin')) not null default 'buyer', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "business_buyer_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_business_buyer_customer_id_unique" ON "business_buyer" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_business_buyer_deleted_at" ON "business_buyer" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_business_buyer_account_id" ON "business_buyer" ("account_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "b2b_quote" cascade;`);

    this.addSql(`drop table if exists "business_account" cascade;`);

    this.addSql(`drop table if exists "business_buyer" cascade;`);
  }

}
