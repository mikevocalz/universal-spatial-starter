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
    // Interac (Canada) only: the Square Terminal that takes the refund.
    device_id: z.string().trim().regex(/^[A-Za-z0-9:_-]{1,128}$/).optional(),
  })
  .strict()

/**
 * POST /admin/square-pos/checkouts/:id/refunds: refunds at Square, then records the refund on the Medusa order (needs refund).
 * With `device_id`, an Interac refund the buyer completes on that Terminal; Medusa records it once Square reports it completed.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => refundCheckout(posDeps(req.scope), actorId(req), req.params.id as string, parse(body, req.body)))
