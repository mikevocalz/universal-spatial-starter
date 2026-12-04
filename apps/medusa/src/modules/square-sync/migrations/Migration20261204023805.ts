import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204023805 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "square_pos_refund" drop constraint if exists "square_pos_refund_binding_id_terminal_refund_id_unique";`);
    this.addSql(`alter table if exists "square_pos_refund" add column if not exists "terminal_refund_id" text null, add column if not exists "device_id" text null;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_square_pos_refund_binding_id_terminal_refund_id_unique" ON "square_pos_refund" ("binding_id", "terminal_refund_id") WHERE terminal_refund_id IS NOT NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_square_pos_refund_binding_id_terminal_refund_id_unique";`);
    this.addSql(`alter table if exists "square_pos_refund" drop column if exists "terminal_refund_id", drop column if exists "device_id";`);
  }

}
