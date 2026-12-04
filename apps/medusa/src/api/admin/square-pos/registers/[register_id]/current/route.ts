import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { currentRegister } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../../../api/admin/square-pos/http"

/** GET /admin/square-pos/registers/:register_id/current?square_location_id=: the open session, or 409 register_closed. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const q = parse(z.object({ square_location_id: ids.location }), req.query)
    return { session: await currentRegister(squareSyncDb(req.scope), actorId(req), parse(ids.register, req.params.register_id), q.square_location_id) }
  })
