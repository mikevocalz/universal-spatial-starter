import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { addPosLine } from "../../../../../../square-pos"
import { actorId, handle, ids, parse } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-pos/carts/:id/lines: adds a variant; Medusa prices it. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(z.object({ variant_id: ids.medusa, quantity: z.number().int().min(1).max(999) }), req.body)
    return { cart: await addPosLine(req.scope, actorId(req), req.params.id as string, input.variant_id, input.quantity) }
  })
