// GET /store/identity/digital/:id/download: the file URL of one of the
// signed-in customer's downloads. Another customer's grant is a 404.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { downloadFor } from "../../../../../../digital"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.json({ download: await downloadFor(req.scope, req.auth_context.actor_id, req.params.id!) })
}
