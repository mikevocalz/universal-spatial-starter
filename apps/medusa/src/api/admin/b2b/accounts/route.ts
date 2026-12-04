import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { b2b, createAccount } from "../../../../b2b/accounts"
import { body, flag, invalid, paymentTerms } from "../../../../b2b/http"

// GET /admin/b2b/accounts: every business account.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const accounts = await b2b(req.scope).listBusinessAccounts({}, { order: { created_at: "DESC" } })
  res.json({ accounts })
}

// POST /admin/b2b/accounts { name, payment_terms?, po_required? }: a pending
// account with its own customer group. Its negotiated prices are price lists
// on that group (Medusa Admin, Price Lists, Customer groups condition).
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const input = body(req)
  const name = typeof input.name === "string" ? input.name.trim() : ""
  if (!name || name.length > 160) throw invalid("name is 1 to 160 characters.")
  const account = await createAccount(req.scope, {
    name,
    payment_terms: paymentTerms(input.payment_terms),
    po_required: flag(input.po_required, "po_required"),
  })
  res.status(201).json({ account })
}
