import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { closeRegister } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, parse } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-pos/register-sessions/:id/close: records the counted cash and the variance (needs register_open_close). */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(z.object({ counted_cash_minor: z.number().int().min(0).max(100_000_000), note: z.string().max(500).optional() }).strict(), req.body)
    return { session: await closeRegister(squareSyncDb(req.scope), actorId(req), req.params.id as string, input) }
  })
