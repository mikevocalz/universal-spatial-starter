import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { resolveConflict } from "../../../../../../modules/square-sync/engine"
import { audit } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, bindingOf, handle, requireManager } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-sync/conflicts/:id/resolve: marks a conflict handled. A recurrence reopens it. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    const bindingId = await bindingOf(db, "square_conflict", req.params.id as string)
    await requireManager(db, userId, bindingId)
    const ok = await resolveConflict(db, req.params.id as string)
    if (ok) await audit(db, bindingId, userId, "sync.conflict.resolved", req.params.id as string)
    if (!ok) res.status(409)
    return { ok, resolved: ok }
  })
