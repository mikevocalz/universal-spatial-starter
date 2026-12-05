import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261205041222 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "grocery_substitution_consent" drop constraint if exists "grocery_substitution_consent_cart_id_line_id_unique";`);
    this.addSql(`create table if not exists "grocery_substitution_consent" ("id" text not null, "cart_id" text not null, "line_id" text not null, "original_variant_id" text not null, "substitute_variant_id" text null, "location_id" text not null, "currency_code" text not null, "quantity" integer not null, "max_unit_minor" integer not null, "version" integer not null, "last_request_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "grocery_substitution_consent_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_grocery_substitution_consent_deleted_at" ON "grocery_substitution_consent" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_grocery_substitution_consent_cart_id_line_id_unique" ON "grocery_substitution_consent" ("cart_id", "line_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "grocery_substitution_consent" cascade;`);
  }

}
