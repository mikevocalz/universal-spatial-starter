import type { MedusaContainer } from "@medusajs/framework/types"

import { LOYALTY_SCHEMA } from "../loyalty/schema"
import { ledgerDb } from "../loyalty/medusa"

// Creates the loyalty ledger and marketing consent tables (src/loyalty/schema.ts).
// Medusa runs each file in src/migration-scripts once, during
// `medusa db:migrate`, and records it in `script_migrations`
// (https://docs.medusajs.com/learn/fundamentals/data-migrations).
// Every statement is IF NOT EXISTS, so a rerun is harmless.
export default async function createLoyaltyLedger({ container }: { container: MedusaContainer }) {
  await ledgerDb(container).raw(LOYALTY_SCHEMA)
}
