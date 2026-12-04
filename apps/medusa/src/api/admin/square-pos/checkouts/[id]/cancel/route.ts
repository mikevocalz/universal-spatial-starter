import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { cancelCheckout } from "../../../../../../modules/square-sync/pos"
import { posDeps } from "../../../../../../square-pos"
import { actorId, handle } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-pos/checkouts/:id/cancel: cancels a checkout before it is paid (needs void). */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => ({ checkout: await cancelCheckout(posDeps(req.scope), actorId(req), req.params.id as string) }))
