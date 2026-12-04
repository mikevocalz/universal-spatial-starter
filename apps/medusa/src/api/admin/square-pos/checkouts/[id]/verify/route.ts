import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { verifyCheckout } from "../../../../../../modules/square-sync/pos"
import { posDeps } from "../../../../../../square-pos"
import { actorId, handle, parse } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-pos/checkouts/:id/verify: reads the payment back from Square; creates the Medusa order once it is paid. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(z.object({ payment_id: z.string().trim().min(1).max(192).optional() }).strict(), req.body ?? {})
    return { checkout: await verifyCheckout(posDeps(req.scope), actorId(req), req.params.id as string, input.payment_id) }
  })
