import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { addBuyer } from "../../../../../../b2b/accounts"
import { body, id, role } from "../../../../../../b2b/http"

// POST /admin/b2b/accounts/:id/buyers { customer_id, role? }: adds or re-roles
// a buyer. A buyer of an approved account gets its prices at once.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const input = body(req)
  const buyer = await addBuyer(req.scope, req.params.id!, id(input.customer_id, "customer_id"), role(input.role))
  res.json({ buyer })
}
