// GET /store/identity/store-credit: the signed-in customer's store credit
// balance and its latest movements.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { describeAccounts, storeCredit } from "../../../../store-credit"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const accounts = await storeCredit(req.scope).listCreditAccounts({ kind: "store_credit", customer_id: req.auth_context.actor_id })
  const described = await describeAccounts(req.scope, accounts)
  res.json({ accounts: described.map(({ customer_id: _c, note: _n, ...rest }) => rest) })
}
