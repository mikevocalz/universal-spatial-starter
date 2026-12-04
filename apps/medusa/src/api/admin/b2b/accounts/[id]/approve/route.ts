import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { setAccountStatus } from "../../../../../../b2b/accounts"
import { actor } from "../../../../../../b2b/http"

// POST /admin/b2b/accounts/:id/approve: its buyers join the account's group
// and the approval group, so its price lists apply to them.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const account = await setAccountStatus(req.scope, req.params.id!, "approved", actor(req, "user"))
  res.json({ account })
}
