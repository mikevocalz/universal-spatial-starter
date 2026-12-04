// POST joins this store's rewards program; DELETE leaves it. Leaving forfeits
// the balance (one ledger line), stops earning at once, and is safe to repeat.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { mapLoyaltyErrors, storeProgram } from "../../../../../loyalty/http"
import { loyalty } from "../../../../../loyalty/medusa"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const program = await storeProgram(req)
  const membership = await mapLoyaltyErrors(() => loyalty(req.scope).enroll(program.merchant_id, req.auth_context.actor_id, new Date()))
  res.json({ membership: { status: membership.status, enrolled_at: membership.enrolled_at } })
}

export const DELETE = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const program = await storeProgram(req)
  const { membership, forfeited } = await mapLoyaltyErrors(() => loyalty(req.scope).cancelMembership(program.merchant_id, req.auth_context.actor_id, new Date()))
  res.json({ membership: { status: membership.status, cancelled_at: membership.cancelled_at }, forfeited_points: forfeited })
}
