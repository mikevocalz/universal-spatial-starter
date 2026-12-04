import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { Modules } from "@medusajs/framework/utils"

import { audit, PosError, setStaffRole, staffAt } from "../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../../api/admin/square-pos/http"

const body = z.object({ square_location_id: ids.location, role: z.enum(["manager", "cashier", "viewer"]).nullable() })

/** PUT /admin/square-pos/staff/:user_id: sets or removes a Medusa admin user's POS role (needs manage_staff). */
export const PUT = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(body, req.body)
    const db = squareSyncDb(req.scope)
    const me = actorId(req)
    const staff = await staffAt(db, me, input.square_location_id, "manage_staff")
    const target = req.params.user_id as string
    if (target === me && input.role !== "manager") throw new PosError("conflict", "Ask another manager to change your own role.")
    const [user] = await req.scope.resolve(Modules.USER).listUsers({ id: [target] }, { select: ["id"] })
    if (!user) throw new PosError("not_found", "That staff member does not exist.")
    await setStaffRole(db, staff.organizationId, target, input.role)
    await audit(db, staff.bindingId, me, "pos.staff.role_set", target, { role: input.role })
    return { user_id: target, role: input.role }
  })
