// GET /store/identity/digital: the signed-in customer's downloads and gift
// cards bought as products (src/digital.ts), newest first.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { customerGrants } from "../../../../digital"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.json({ grants: await customerGrants(req.scope, req.auth_context.actor_id) })
}
