import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { replayEvent } from "../../../../../../modules/square-sync/engine"
import { squareSyncDb } from "../../../../../../square-sync"

/** POST /admin/square-sync/inbox/:id/replay: queues a stored event again. Replays never apply a change twice. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const queued = await replayEvent(squareSyncDb(req.scope), req.params.id as string)
  res.status(queued ? 200 : 409).json({ queued })
}
