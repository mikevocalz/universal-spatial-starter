import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { PAYLOAD_SYNC_ALL_EVENT, payloadConfigured } from "../../../../payload-sync"
import { readSyncRun, writeSyncRun } from "../../../../payload-sync-status"

// Admin routes need a signed-in Medusa user (Medusa applies its admin
// authentication to every route under /admin).

/** A run still marked running after this long is treated as stopped, so the page can start another. */
const STALE_RUN_MS = 15 * 60 * 1000

/** GET /admin/payload/sync: the last full sync, for the settings page. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  res.json({ configured: payloadConfigured(req.scope), last_run: await readSyncRun(req.scope) })
}

/**
 * POST /admin/payload/sync: starts the full product sync (guide step 7a). The
 * payload-sync-all subscriber runs it and records the result; GET reads it.
 * A second press while a run is going answers 409 instead of queueing another.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const last = await readSyncRun(req.scope)
  if (last?.state === "running" && Date.now() - Date.parse(last.started_at) < STALE_RUN_MS) {
    res.status(409).json({ message: "A sync is already running.", last_run: last })
    return
  }
  const run = { state: "running" as const, started_at: new Date().toISOString(), finished_at: null, report: null, error: null }
  await writeSyncRun(req.scope, run)
  await req.scope.resolve(Modules.EVENT_BUS).emit({ name: PAYLOAD_SYNC_ALL_EVENT, data: {} })
  res.status(202).json({ message: "Syncing products to Payload.", last_run: run })
}
