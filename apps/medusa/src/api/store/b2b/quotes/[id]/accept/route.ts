import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { actor, body, flag, invalid } from "../../../../../../b2b/http"
import { acceptQuote } from "../../../../../../b2b/quotes"
import { parsePoNumber } from "../../../../../../b2b/terms"

// POST /store/b2b/quotes/:id/accept { po_number? }: an approver or admin of
// the account places the quote's order at its agreed prices and terms.
// Repeating it answers the same order (`replayed: true`).
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const input = body(req)
  const poNumber = input.po_number === undefined || input.po_number === "" ? undefined : parsePoNumber(input.po_number)
  if (input.po_number !== undefined && input.po_number !== "" && poNumber === undefined) {
    throw invalid("A purchase-order number is up to 64 letters, digits, spaces and . _ / # -.")
  }
  const result = await acceptQuote(req.scope, { quote_id: req.params.id!, customer_id: actor(req, "customer"), po_number: poNumber, recover_only: flag(input.recover_only, "recover_only") })
  res.set("Cache-Control", "no-store")
  res.json({ order_id: result.order_id, replayed: result.replayed, quote: { id: result.quote.id, status: result.quote.status, payment_terms: result.quote.payment_terms, po_number: result.quote.po_number }, invoice: result.invoice })
}
