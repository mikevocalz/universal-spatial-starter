import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { Modules } from "@medusajs/framework/utils"

import { openRegister, PosError, staffAt } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-pos/registers/:register_id/open: opens a register session with its float (needs register_open_close). */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(z.object({ square_location_id: ids.location, opening_float_minor: z.number().int().min(0).max(100_000_000), idempotency_key: ids.key }).strict(), req.body)
    const registerId = parse(ids.register, req.params.register_id)
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    const staff = await staffAt(db, userId, input.square_location_id, "register_open_close")
    if (!staff.regionId) throw new PosError("unsupported", "Set this location's region first; the register counts in its currency.")
    const region = await req.scope.resolve(Modules.REGION).retrieveRegion(staff.regionId)
    return { session: await openRegister(db, userId, registerId, { ...input, currency: region.currency_code }) }
  })
