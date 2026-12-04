import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { updatePosLine } from "../../../../../../../square-pos"
import { actorId, handle, parse } from "../../../../../../../api/admin/square-pos/http"

/** POST /admin/square-pos/carts/:id/lines/:line_id: changes a quantity; 0 removes the line. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(z.object({ quantity: z.number().int().min(0).max(999) }), req.body)
    return { cart: await updatePosLine(req.scope, actorId(req), req.params.id as string, req.params.line_id as string, input.quantity) }
  })
