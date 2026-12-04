import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { listRegisterSessions } from "../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../square-sync"
import { actorId, handle, ids, page, parse } from "../../../../api/admin/square-pos/http"

/** GET /admin/square-pos/register-sessions?square_location_id=&register_id=&status=&limit=&offset= */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const q = parse(page.extend({ square_location_id: ids.location, register_id: ids.register.optional(), status: z.enum(["open", "closed"]).optional() }), req.query)
    return listRegisterSessions(squareSyncDb(req.scope), actorId(req), q.square_location_id, { registerId: q.register_id, status: q.status, limit: q.limit, offset: q.offset })
  })
