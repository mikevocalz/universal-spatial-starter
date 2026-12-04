import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { listMovements } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle } from "../../../../../../api/admin/square-pos/http"

/** GET /admin/square-pos/register-sessions/:id/movements */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => listMovements(squareSyncDb(req.scope), actorId(req), req.params.id as string))
