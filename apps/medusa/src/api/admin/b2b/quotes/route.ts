import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { b2b } from "../../../../b2b/accounts"
import { actor, body, id, invalid, paymentTerms } from "../../../../b2b/http"
import { issueQuote } from "../../../../b2b/quotes"
import { expiryFrom, QUOTE_VALID_DAYS } from "../../../../b2b/terms"

// GET /admin/b2b/quotes?account_id=: issued quotes, newest first.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const accountId = typeof req.query.account_id === "string" ? req.query.account_id : undefined
  const quotes = await b2b(req.scope).listB2BQuotes(accountId ? { account_id: accountId } : {}, { order: { created_at: "DESC" }, take: 100 })
  res.json({ quotes })
}

// POST /admin/b2b/quotes { draft_order_id, payment_terms?, valid_days? }:
// offers a Medusa draft order to its customer's business account on the
// account's terms (or these), until it expires.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const input = body(req)
  const expiresAt = expiryFrom(new Date(), input.valid_days)
  if (!expiresAt) throw invalid(`valid_days is a whole number from ${QUOTE_VALID_DAYS.min} to ${QUOTE_VALID_DAYS.max}.`)
  const quote = await issueQuote(req.scope, {
    draft_order_id: id(input.draft_order_id, "draft_order_id"),
    issued_by: actor(req, "user"),
    expires_at: expiresAt,
    payment_terms: paymentTerms(input.payment_terms),
  })
  res.status(201).json({ quote })
}
