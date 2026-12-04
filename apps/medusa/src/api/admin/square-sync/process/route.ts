import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { runSquareSync } from "../../../../jobs/process-square-sync"
import { squareSyncDb } from "../../../../square-sync"
import { actorId, handle, managedBindings } from "../../../../api/admin/square-pos/http"
import { PosError } from "../../../../modules/square-sync/pos"

/** POST /admin/square-sync/process: runs the inbox, outbox and checkout recovery now instead of waiting for the next job tick. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    if (!(await managedBindings(squareSyncDb(req.scope), actorId(req))).length) throw new PosError("forbidden", "Only a Square manager can run the sync.")
    return runSquareSync(req.scope)
  })
