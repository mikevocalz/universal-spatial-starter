import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { replayEvent } from "../../../../../../modules/square-sync/engine"
import { audit } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, bindingOf, handle, requireManager } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-sync/inbox/:id/replay: queues a stored event again. Replays never apply a change twice. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    const bindingId = await bindingOf(db, "square_inbox_event", req.params.id as string)
    await requireManager(db, userId, bindingId)
    const ok = await replayEvent(db, req.params.id as string)
    if (ok) await audit(db, bindingId, userId, "sync.inbox.replay", req.params.id as string)
    if (!ok) res.status(409)
    return { ok, queued: ok }
  })
