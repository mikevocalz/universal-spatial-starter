import type { MedusaContainer } from "@medusajs/framework/types"

import { dispatchOutbox, importCatalog, processInbox } from "../modules/square-sync/engine"
import { recoverCheckouts, recoverTerminal } from "../modules/square-sync/pos"
import { posMedusaPorts } from "../square-pos"
import { medusaPorts, squareSyncApi, squareSyncDb } from "../square-sync"

/**
 * Applies stored Square events, sends queued writes, re-reads Terminal
 * checkouts and refunds a webhook may have missed, and finishes or unwinds
 * point-of-sale checkouts a crashed worker left behind. Writes and recovery
 * need a Square client; without one they wait (fail closed).
 */
export async function runSquareSync(container: MedusaContainer) {
  const db = squareSyncDb(container)
  const api = squareSyncApi(container)
  const pos = api ? { db, api, medusa: posMedusaPorts(container) } : null
  const ports = medusaPorts(container)
  const inbox = await processInbox(db, ports, { limit: 200, pos })
  if (!api || !pos) return { inbox, outbox: { sent: 0, failed: 0 }, checkouts: { completed: 0, failed: 0 }, skipped: "square_api_unavailable" as const }
  const outbox = await dispatchOutbox(db, api, { limit: 100 })
  // Terminal first, so a checkout it finds paid gets its Medusa order from recoverCheckouts in the same run.
  const terminal = await recoverTerminal(pos)
  const checkouts = await recoverCheckouts(pos)
  const dirtyBindings = await db.query<{ id: string }>(
    `SELECT id FROM square_binding b WHERE state = 'active' AND catalog_source = 'square' AND catalog_stale_at IS NOT NULL AND deleted_at IS NULL
       AND EXISTS (SELECT 1 FROM square_location_map l WHERE l.binding_id = b.id AND l.sales_channel_id IS NOT NULL AND l.deleted_at IS NULL)
       ORDER BY catalog_stale_at, id`
  )
  for (const { id } of dirtyBindings) {
    try {
      await importCatalog(db, api, ports, id)
    } catch {
      // Keep the dirty timestamp for retry; other merchants and POS recovery remain independent.
      container.resolve("logger").warn(`Square catalog import will retry for binding ${id}`)
    }
  }
  return { inbox, outbox, terminal, checkouts }
}

// Medusa's Postgres-backed scheduled jobs (ADR 0013): one run per tick across instances.
export default async function processSquareSync(container: MedusaContainer) {
  await runSquareSync(container)
}

export const config = {
  name: "process-square-sync",
  schedule: "* * * * *",
}
