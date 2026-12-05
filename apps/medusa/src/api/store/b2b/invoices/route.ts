import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { buyerOf } from "../../../../b2b/accounts"
import { actor } from "../../../../b2b/http"
import { invoicesFor, reconcileInvoices } from "../../../../b2b/invoices"

// GET /store/b2b/invoices: the signed-in buyer's business account invoices,
// with what is paid and what is owed. A customer with no account gets none.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const membership = await buyerOf(req.scope, actor(req, "customer"))
  res.set("Cache-Control", "no-store")
  if (!membership) return res.json({ invoices: [] })
  const invoices = await invoicesFor(req.scope, { account_id: membership.account.id })
  const reconciled = await reconcileInvoices(req.scope, invoices)
  res.json({ invoices: reconciled.map(({ invoice, status, paid, balance }) => ({ ...invoice, status, paid, balance })) })
}
