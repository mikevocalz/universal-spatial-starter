import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { changePosPromotion } from "../../../../../../../square-pos"
import { actorId, handle } from "../../../../../../../api/admin/square-pos/http"

/** DELETE /admin/square-pos/carts/:id/promotions/:code */
export const DELETE = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => ({ cart: await changePosPromotion(req.scope, actorId(req), req.params.id as string, String(req.params.code).slice(0, 64), "remove") }))
