import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { retryOutbox } from "../../../../../../modules/square-sync/engine"
import { audit } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, bindingOf, handle, requireManager } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-sync/outbox/:id/retry: queues a failed or cancelled write again under its same idempotency key. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    const bindingId = await bindingOf(db, "square_outbox", req.params.id as string)
    await requireManager(db, userId, bindingId)
    const ok = await retryOutbox(db, req.params.id as string)
    if (ok) await audit(db, bindingId, userId, "sync.outbox.retry", req.params.id as string)
    if (!ok) res.status(409)
    return { ok }
  })
