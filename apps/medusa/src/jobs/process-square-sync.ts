import type { MedusaContainer } from "@medusajs/framework/types"

import { dispatchOutbox, processInbox } from "../modules/square-sync/engine"
import { medusaPorts, squareSyncApi, squareSyncDb } from "../square-sync"

/** Applies stored Square events, then sends queued writes when a Square client is registered. */
export async function runSquareSync(container: MedusaContainer) {
  const db = squareSyncDb(container)
  const inbox = await processInbox(db, medusaPorts(container), { limit: 200 })
  const api = squareSyncApi(container)
  const outbox = api ? await dispatchOutbox(db, api, { limit: 100 }) : { sent: 0, failed: 0, skipped: "square_api_unavailable" as const }
  return { inbox, outbox }
}

// Medusa's Postgres-backed scheduled jobs (ADR 0013): one run per tick across instances.
export default async function processSquareSync(container: MedusaContainer) {
  await runSquareSync(container)
}

export const config = {
  name: "process-square-sync",
  schedule: "* * * * *",
}
