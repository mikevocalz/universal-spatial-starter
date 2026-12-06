import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261206022500 extends Migration {
  override async up(): Promise<void> {
    this.addSql("alter table square_variation_map drop constraint square_variation_map_source_check")
    this.addSql("alter table square_variation_map add constraint square_variation_map_source_check check (source in ('sku_match','manual','medusa_export','square_import'))")
    this.addSql("update square_binding set catalog_stale_at = now() where state = 'active' and catalog_source = 'square' and deleted_at is null")
  }

  override async down(): Promise<void> {
    this.addSql("update square_variation_map set source = 'manual' where source = 'square_import'")
    this.addSql("alter table square_variation_map drop constraint square_variation_map_source_check")
    this.addSql("alter table square_variation_map add constraint square_variation_map_source_check check (source in ('sku_match','manual','medusa_export'))")
  }
}
