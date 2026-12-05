import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { actor, id } from "../../../../../b2b/http"
import { quoteDraftWorkspace } from "../../../../../b2b/quotes"

// Read the B2B offer attached to the draft the staff member is viewing.
// Mutation stays on the established quote issue and withdrawal routes.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  actor(req, "user")
  res.set("Cache-Control", "no-store")
  res.json(await quoteDraftWorkspace(req.scope, id(req.params.id, "draft_order_id")))
}
