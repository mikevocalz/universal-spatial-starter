import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { listBuyers, retrieveAccount, updateTerms } from "../../../../../b2b/accounts"
import { body, flag, paymentTerms } from "../../../../../b2b/http"

// GET /admin/b2b/accounts/:id: the account, its terms and its buyers.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const account = await retrieveAccount(req.scope, req.params.id!)
  res.json({ account, buyers: await listBuyers(req.scope, account.id) })
}

// POST /admin/b2b/accounts/:id { payment_terms?, po_required? }: the default
// terms for quotes issued from now on. Issued quotes keep theirs.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const input = body(req)
  const account = await updateTerms(req.scope, req.params.id!, {
    ...(input.payment_terms !== undefined ? { payment_terms: paymentTerms(input.payment_terms) } : {}),
    ...(input.po_required !== undefined ? { po_required: flag(input.po_required, "po_required") } : {}),
  })
  res.json({ account })
}
