import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { statementPeriod, vendorStatement } from "../../../marketplace/statement"

// Vendor read-only ledger statement. No payout status, available-balance
// estimate or provider data is returned.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const auth = req.auth_context
  if (auth?.actor_type !== "vendor" || !auth.actor_id || !auth.auth_identity_id) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in as an active invited vendor.")
  }
  const period = statementPeriod(req.query)
  res.json(await vendorStatement(req.scope, { actorId: auth.actor_id, authIdentityId: auth.auth_identity_id }, period))
}
