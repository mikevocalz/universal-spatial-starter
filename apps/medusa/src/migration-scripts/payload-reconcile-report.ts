import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

// Creates the table the nightly reconcile writes to (src/reconcile/store.ts).
// Medusa runs each file in src/migration-scripts once, during
// `medusa db:migrate`, and records it in `script_migrations`
// (https://docs.medusajs.com/learn/fundamentals/data-migrations).
// IF NOT EXISTS keeps a rerun harmless.
export default async function createPayloadReconcileReport({ container }: { container: MedusaContainer }) {
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as unknown as { raw(sql: string): Promise<unknown> }
  await knex.raw(`
    create table if not exists "payload_reconcile_report" (
      "id" text not null,
      "state" text not null check ("state" in ('succeeded', 'drift', 'failed', 'not_configured')),
      "started_at" timestamptz not null,
      "finished_at" timestamptz not null,
      "medusa_products" integer not null default 0,
      "payload_documents" integer not null default 0,
      "missing_in_payload" integer not null default 0,
      "orphaned_in_payload" integer not null default 0,
      "variant_mismatches" integer not null default 0,
      "findings" jsonb not null default '[]'::jsonb,
      "truncated" boolean not null default false,
      "error" text null,
      constraint "payload_reconcile_report_pkey" primary key ("id")
    );
    create index if not exists "IDX_payload_reconcile_report_started_at" on "payload_reconcile_report" ("started_at" desc);
  `)
}
