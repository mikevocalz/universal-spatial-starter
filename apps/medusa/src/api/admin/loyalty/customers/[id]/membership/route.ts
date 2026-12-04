// DELETE /admin/loyalty/customers/:id/membership?merchant_id=: staff cancel a
// membership (for the customer). Same rule as the customer's own cancel: the
// balance is forfeited once and earning stops.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { mapLoyaltyErrors } from "../../../../../../loyalty/http"
import { loyalty } from "../../../../../../loyalty/medusa"

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  const result = await mapLoyaltyErrors(() => loyalty(req.scope).cancelMembership(req.query.merchant_id as string, req.params.id as string, new Date()))
  res.json({ membership: result.membership, forfeited_points: result.forfeited })
}
