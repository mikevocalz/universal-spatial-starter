import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204201622 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "b2b_invoice" drop constraint if exists "b2b_invoice_order_id_unique";`);
    this.addSql(`alter table if exists "b2b_invoice" drop constraint if exists "b2b_invoice_quote_id_unique";`);
    this.addSql(`alter table if exists "b2b_invoice" drop constraint if exists "b2b_invoice_number_unique";`);
    this.addSql(`create table if not exists "b2b_invoice" ("id" text not null, "number" text not null, "account_id" text not null, "quote_id" text not null, "order_id" text not null, "currency_code" text not null, "amount" numeric not null, "payment_terms" text check ("payment_terms" in ('prepaid', 'net_15', 'net_30', 'net_60')) not null, "po_number" text null, "issued_at" timestamptz not null, "due_at" timestamptz not null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "b2b_invoice_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_b2b_invoice_number_unique" ON "b2b_invoice" ("number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_b2b_invoice_quote_id_unique" ON "b2b_invoice" ("quote_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_b2b_invoice_order_id_unique" ON "b2b_invoice" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_b2b_invoice_deleted_at" ON "b2b_invoice" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_b2b_invoice_account_id" ON "b2b_invoice" ("account_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "b2b_invoice" cascade;`);
  }

}
