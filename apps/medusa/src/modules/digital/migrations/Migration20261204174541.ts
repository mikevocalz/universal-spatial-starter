import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204174541 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "digital_grant" drop constraint if exists "digital_grant_line_item_id_unit_index_unique";`);
    this.addSql(`create table if not exists "digital_grant" ("id" text not null, "order_id" text not null, "line_item_id" text not null, "unit_index" integer not null default 0, "customer_id" text not null, "variant_id" text null, "kind" text check ("kind" in ('download', 'gift_card')) not null, "title" text not null, "file_id" text null, "credit_account_id" text null, "code" text null, "revoked_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "digital_grant_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_digital_grant_deleted_at" ON "digital_grant" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_digital_grant_line_item_id_unit_index_unique" ON "digital_grant" ("line_item_id", "unit_index") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_digital_grant_customer_id" ON "digital_grant" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_digital_grant_order_id" ON "digital_grant" ("order_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "digital_grant" cascade;`);
  }

}
