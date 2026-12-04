// GET /admin/loyalty/customers/:id?merchant_id=: one customer's rewards for
// one merchant: balance, tier, membership, history (with staff notes), the
// ledger check and marketing consent. This is the read contract the CRM
// panel (#125) consumes; it holds no contact details.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { mapLoyaltyErrors } from "../../../../../loyalty/http"
import { ledgerDb, loyalty } from "../../../../../loyalty/medusa"
import { requireIdentifier } from "../../../../../loyalty/policy"
import { readConsent } from "../../../../../marketing/consent"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const { merchantId, customerId } = await mapLoyaltyErrors(async () => ({
    merchantId: requireIdentifier(req.query.merchant_id, "merchant_id"),
    customerId: requireIdentifier(req.params.id, "customer id"),
  }))
  const ledger = loyalty(req.scope)
  const [summary, problems, consent] = await Promise.all([
    ledger.summary(merchantId, customerId, 100),
    ledger.verifyAccount(merchantId, customerId),
    readConsent(ledgerDb(req.scope), merchantId, customerId),
  ])
  res.set("Cache-Control", "no-store")
  res.json({ account: summary, ledger_check: { balanced: problems.length === 0, problems }, marketing_consent: consent })
}
