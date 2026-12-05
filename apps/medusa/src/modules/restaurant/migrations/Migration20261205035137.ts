import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261205035137 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kitchen_stock_hold" ("id" text not null, "cart_id" text not null, "stock_location_id" text not null, "inventory_item_id" text not null, "quantity" integer not null, "expires_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kitchen_stock_hold_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kitchen_stock_hold_cart_id" ON "kitchen_stock_hold" ("cart_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kitchen_stock_hold_deleted_at" ON "kitchen_stock_hold" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kitchen_stock_hold_stock_location_id_inventory_item_id" ON "kitchen_stock_hold" ("stock_location_id", "inventory_item_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kitchen_stock_hold" cascade;`);
  }

}
