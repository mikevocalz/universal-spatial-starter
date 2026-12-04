import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { staffAt } from "../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../api/admin/square-pos/http"

/** GET /admin/square-pos/me?square_location_id=: the staff member's POS role and permissions at this location. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const q = parse(z.object({ square_location_id: ids.location }), req.query)
    const userId = actorId(req)
    const staff = await staffAt(squareSyncDb(req.scope), userId, q.square_location_id)
    return { user_id: userId, organization_id: staff.organizationId, role: staff.role, permissions: staff.permissions }
  })
