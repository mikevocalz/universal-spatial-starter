import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { Modules } from "@medusajs/framework/utils"

import { listStaff, staffAt } from "../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../api/admin/square-pos/http"

/** GET /admin/square-pos/staff?square_location_id=: the organization's POS roles (needs manage_staff). */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const q = parse(z.object({ square_location_id: ids.location }), req.query)
    const db = squareSyncDb(req.scope)
    const staff = await staffAt(db, actorId(req), q.square_location_id, "manage_staff")
    const rows = await listStaff(db, staff.organizationId)
    const users = rows.length ? await req.scope.resolve(Modules.USER).listUsers({ id: rows.map((r) => r.user_id) }, { select: ["id", "email"] }) : []
    return {
      staff: rows.map((r) => ({ user_id: r.user_id, email: users.find((u) => u.id === r.user_id)?.email ?? null, role: r.role, updated_at: new Date(r.updated_at).toISOString() })),
    }
  })
