import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { buyerOf } from "../../../../b2b/accounts"
import { actor } from "../../../../b2b/http"

// GET /store/b2b/account: the signed-in customer's own business account,
// role and terms, or `{ account: null }`. The customer comes from the token only.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const membership = await buyerOf(req.scope, actor(req, "customer"))
  res.set("Cache-Control", "no-store")
  if (!membership) return res.json({ account: null })
  const { account, buyer } = membership
  res.json({
    account: { id: account.id, name: account.name, status: account.status, payment_terms: account.payment_terms, po_required: account.po_required },
    role: buyer.role,
  })
}
