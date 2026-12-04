import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { entriesFor, reconcileOrder } from "../../../../../../marketplace/ledger"

// GET /admin/marketplace/orders/:id/commissions: the order's ledger entries
// and its reconciliation against the order's lines and received returns.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const orderId = req.params.id!
  res.json({ entries: await entriesFor(req.scope, { order_id: orderId }), reconciliation: await reconcileOrder(req.scope, orderId) })
}
