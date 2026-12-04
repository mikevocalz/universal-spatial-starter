import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { changePosPromotion } from "../../../../../../square-pos"
import { actorId, handle, parse } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-pos/carts/:id/promotions: applies a Medusa promotion code (needs manual_discount). */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(z.object({ code: z.string().trim().min(1).max(64) }), req.body)
    return { cart: await changePosPromotion(req.scope, actorId(req), req.params.id as string, input.code, "add") }
  })
