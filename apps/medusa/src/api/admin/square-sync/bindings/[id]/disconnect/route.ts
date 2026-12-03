import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { disconnectBinding } from "../../../../../../modules/square-sync/engine"
import { squareSyncDb } from "../../../../../../square-sync"

/**
 * POST /admin/square-sync/bindings/:id/disconnect: stops the sync for this
 * binding. Its locations are retired, its queued writes cancelled and its
 * unprocessed events ignored. Revoking the Square grant itself stays in
 * Payload's merchant settings (POST /square/disconnect).
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const done = await disconnectBinding(squareSyncDb(req.scope), req.params.id as string)
  res.status(done ? 200 : 404).json({ disconnected: done })
}
