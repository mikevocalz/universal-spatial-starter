import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { cashMovement } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-pos/register-sessions/:id/cash-movements: cash paid in or out of an open register (needs cash_movement). */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(
      z.object({ type: z.enum(["paid_in", "paid_out"]), amount_minor: z.number().int().positive().max(100_000_000), reason: z.string().trim().min(1).max(200), idempotency_key: ids.key }).strict(),
      req.body
    )
    return cashMovement(squareSyncDb(req.scope), actorId(req), req.params.id as string, input)
  })
