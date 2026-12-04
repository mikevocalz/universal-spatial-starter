import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { disconnectBinding } from "../../../../../../modules/square-sync/engine"
import { audit } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, requireManager } from "../../../../../../api/admin/square-pos/http"

/**
 * POST /admin/square-sync/bindings/:id/disconnect: stops the sync for this
 * binding. Its locations are retired, its queued writes cancelled and its
 * unprocessed events ignored. Revoking the Square grant itself stays in
 * Payload's merchant settings (POST /square/disconnect).
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    await requireManager(db, userId, req.params.id as string)
    const done = await disconnectBinding(db, req.params.id as string)
    if (done) await audit(db, req.params.id as string, userId, "sync.binding.disconnected", null)
    if (!done) res.status(404)
    return { disconnected: done }
  })
