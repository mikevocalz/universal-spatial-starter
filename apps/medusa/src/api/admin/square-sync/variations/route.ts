import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { listSync } from "../../../../modules/square-sync/engine"
import { squareSyncDb } from "../../../../square-sync"
import { actorId, handle, managedBindings, page, parse } from "../../../../api/admin/square-pos/http"

/** GET /admin/square-sync/variations?binding_id=&status=&limit=&offset=: only bindings the staff member manages. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const q = parse(page.extend({ binding_id: z.string().max(64).optional(), status: z.string().max(32).optional() }), req.query)
    const db = squareSyncDb(req.scope)
    const managed = await managedBindings(db, actorId(req))
    const bindingIds = q.binding_id ? managed.filter((id) => id === q.binding_id) : managed
    if (!bindingIds.length) return { rows: [], count: 0, limit: q.limit, offset: q.offset }
    return listSync(db, "variations", { bindingIds, status: q.status, limit: q.limit, offset: q.offset })
  })
