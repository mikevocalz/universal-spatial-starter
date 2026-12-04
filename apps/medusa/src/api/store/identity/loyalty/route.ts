// GET /store/identity/loyalty: the signed-in customer's rewards under this
// store's program (balance, tier, next expiry, recent history) and their
// marketing consent. Only their own account; the merchant comes from the
// publishable key, never from the request.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { customerSummary, publicProgram, storeProgram } from "../../../../loyalty/http"
import { ledgerDb, loyalty } from "../../../../loyalty/medusa"
import { readConsent } from "../../../../marketing/consent"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const program = await storeProgram(req)
  const customerId = req.auth_context.actor_id
  const summary = await loyalty(req.scope).summary(program.merchant_id, customerId)
  const consent = await readConsent(ledgerDb(req.scope), program.merchant_id, customerId)
  res.set("Cache-Control", "no-store")
  res.json({ program: publicProgram(program), account: customerSummary(summary), marketing_consent: consent.status })
}
