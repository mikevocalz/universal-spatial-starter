import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { actor } from "../../../../../../b2b/http"
import { withdrawQuote } from "../../../../../../b2b/quotes"

// POST /admin/b2b/quotes/:id/withdraw: takes back a quote nobody has accepted.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  actor(req, "user")
  res.json({ quote: await withdrawQuote(req.scope, req.params.id!) })
}
