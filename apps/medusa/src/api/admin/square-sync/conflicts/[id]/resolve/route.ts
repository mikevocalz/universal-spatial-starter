import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { resolveConflict } from "../../../../../../modules/square-sync/engine"
import { squareSyncDb } from "../../../../../../square-sync"

/** POST /admin/square-sync/conflicts/:id/resolve: marks a conflict handled. A recurrence reopens it. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const resolved = await resolveConflict(squareSyncDb(req.scope), req.params.id as string)
  res.status(resolved ? 200 : 404).json({ resolved })
}
