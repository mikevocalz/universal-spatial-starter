import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ACCEPTING_ROLES, b2b, buyerOf } from "../../../../b2b/accounts"
import { actor } from "../../../../b2b/http"

// GET /store/b2b/quotes: the quotes of the signed-in buyer's account.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const membership = await buyerOf(req.scope, actor(req, "customer"))
  res.set("Cache-Control", "no-store")
  if (!membership) return res.json({ business: null, quotes: [] })
  const quotes = await b2b(req.scope).listB2BQuotes(
    { account_id: membership.account.id },
    { order: { created_at: "DESC" }, take: 100, select: ["id", "draft_order_id", "currency_code", "lines", "agreed_subtotal", "payment_terms", "expires_at", "status", "order_id", "po_number", "created_at"] },
  )
  res.json({
    business: {
      can_accept_quotes: ACCEPTING_ROLES.includes(membership.buyer.role),
      po_required: membership.account.po_required,
    },
    quotes,
  })
}
