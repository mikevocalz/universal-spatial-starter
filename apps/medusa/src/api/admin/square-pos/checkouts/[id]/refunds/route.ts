import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { refundCheckout } from "../../../../../../modules/square-sync/pos"
import { posDeps } from "../../../../../../square-pos"
import { actorId, handle, ids, parse } from "../../../../../../api/admin/square-pos/http"

const body = z
  .object({
    amount_minor: z.number().int().positive().max(100_000_000).optional(),
    reason: z.string().trim().min(1).max(192),
    idempotency_key: ids.key,
    register_id: ids.register.optional(),
  })
  .strict()

/** POST /admin/square-pos/checkouts/:id/refunds: refunds at Square, then records the refund on the Medusa order (needs refund). */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => refundCheckout(posDeps(req.scope), actorId(req), req.params.id as string, parse(body, req.body)))
