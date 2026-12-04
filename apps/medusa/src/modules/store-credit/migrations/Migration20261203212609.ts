import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261203212609 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "credit_entry" drop constraint if exists "credit_entry_idempotency_key_unique";`);
    this.addSql(`alter table if exists "credit_account" drop constraint if exists "credit_account_customer_id_currency_code_unique";`);
    this.addSql(`alter table if exists "credit_account" drop constraint if exists "credit_account_code_hash_unique";`);
    this.addSql(`create table if not exists "credit_account" ("id" text not null, "kind" text check ("kind" in ('gift_card', 'store_credit')) not null, "customer_id" text null, "code_hash" text null, "code_last4" text null, "currency_code" text not null, "note" text null, "disabled_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "credit_account_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_credit_account_deleted_at" ON "credit_account" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_credit_account_code_hash_unique" ON "credit_account" ("code_hash") WHERE code_hash IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_credit_account_customer_id_currency_code_unique" ON "credit_account" ("customer_id", "currency_code") WHERE kind = 'store_credit' AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "credit_entry" ("id" text not null, "account_id" text not null, "amount" numeric not null, "kind" text check ("kind" in ('issue', 'redeem', 'release', 'refund', 'adjust')) not null, "reference" text null, "idempotency_key" text not null, "note" text null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "credit_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_credit_entry_idempotency_key_unique" ON "credit_entry" ("idempotency_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_credit_entry_deleted_at" ON "credit_entry" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_credit_entry_account_id" ON "credit_entry" ("account_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "credit_account" cascade;`);

    this.addSql(`drop table if exists "credit_entry" cascade;`);
  }

}
