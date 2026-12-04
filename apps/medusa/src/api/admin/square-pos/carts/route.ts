import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { createPosCart } from "../../../../square-pos"
import { actorId, handle, ids, parse } from "../../../../api/admin/square-pos/http"

/** POST /admin/square-pos/carts: a Medusa cart in the location's region and sales channel. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(z.object({ square_location_id: ids.location }), req.body)
    return { cart: await createPosCart(req.scope, actorId(req), input.square_location_id) }
  })
