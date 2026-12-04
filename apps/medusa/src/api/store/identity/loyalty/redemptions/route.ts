// POST /store/identity/loyalty/redemptions { points, idempotency_key }: turns
// points into store credit through the redeem-loyalty-points workflow. The
// debit runs under the account lock, so concurrent redemptions never spend
// more than the balance; a retry with the same key returns the first result;
// if the credit cannot be issued the points come back.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { stringBody, storeProgram } from "../../../../../loyalty/http"
import { redeemLoyaltyPointsWorkflow } from "../../../../../workflows/redeem-loyalty-points"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const program = await storeProgram(req)
  const body = stringBody(req)
  if (typeof body.idempotency_key !== "string" || typeof body.points !== "number") {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Send the points to redeem and an idempotency_key.")
  }
  const { result } = await redeemLoyaltyPointsWorkflow(req.scope).run({
    input: { merchant_id: program.merchant_id, customer_id: req.auth_context.actor_id, points: body.points, idempotency_key: body.idempotency_key },
  })
  res.json({
    redemption: {
      points: result.points,
      credit_amount: result.credit_cents / 100,
      currency_code: result.currency_code,
      reference: result.reference,
      replayed: !result.created,
    },
  })
}
