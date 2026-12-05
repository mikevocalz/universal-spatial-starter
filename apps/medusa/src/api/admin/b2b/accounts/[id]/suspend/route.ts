import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { setAccountStatus } from "../../../../../../b2b/accounts"
import { actor } from "../../../../../../b2b/http"

// POST /admin/b2b/accounts/:id/suspend: its buyers leave the account's group
// and the approval group, so they pay retail from their next price; bags they
// filled earlier are refused at checkout (src/b2b/price-guard.ts).
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const account = await setAccountStatus(req.scope, req.params.id!, "suspended", actor(req, "user"))
  res.json({ account })
}
