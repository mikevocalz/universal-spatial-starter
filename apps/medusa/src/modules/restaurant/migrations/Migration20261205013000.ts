import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261205013000 extends Migration {
  override async up(): Promise<void> {
    this.addSql('alter table "kitchen_ticket" add column "prep_not_before" timestamptz null;')
  }

  override async down(): Promise<void> {
    this.addSql('alter table "kitchen_ticket" drop column "prep_not_before";')
  }
}
