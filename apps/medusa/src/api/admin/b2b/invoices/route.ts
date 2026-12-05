import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { invoicesFor, reconcileInvoices } from "../../../../b2b/invoices"

// GET /admin/b2b/invoices?account_id=: invoices, newest first, each with what
// was paid against its order, the balance, paid / open / overdue, and any
// way it disagrees with the order.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const accountId = typeof req.query.account_id === "string" ? req.query.account_id : undefined
  const invoices = await invoicesFor(req.scope, accountId ? { account_id: accountId } : {})
  res.json({ invoices: await reconcileInvoices(req.scope, invoices) })
}
