import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { removeBuyer } from "../../../../../../../b2b/accounts"

// DELETE /admin/b2b/accounts/:id/buyers/:customer_id: the customer stops
// buying for the account and leaves its groups.
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await removeBuyer(req.scope, req.params.id!, req.params.customer_id!)
  res.json({ customer_id: req.params.customer_id, deleted: true })
}
