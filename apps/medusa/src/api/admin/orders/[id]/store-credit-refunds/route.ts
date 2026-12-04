// POST /admin/orders/:id/store-credit-refunds { amount }: refunds what the
// store owes on an order (after a return, an exchange for less, a price
// adjustment) to the customer's store credit instead of their payment.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { describeAccounts, refundOrderToStoreCredit } from "../../../../../store-credit"

export async function POST(req: MedusaRequest<{ amount?: unknown }>, res: MedusaResponse) {
  const body = (req.body ?? {}) as { amount?: unknown }
  const { account } = await refundOrderToStoreCredit(req.scope, req.params.id!, body)
  const [described] = await describeAccounts(req.scope, [account])
  res.json({ account: described })
}
