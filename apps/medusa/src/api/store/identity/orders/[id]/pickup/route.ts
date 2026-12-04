// GET /store/identity/orders/:id/pickup: where and how far along a pickup or
// curbside order is, for the signed-in customer who placed it. An order that
// is not the caller's answers 404, the same as one that does not exist.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { customerPickup } from "../../../../../../pickup-store"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.json({ pickup: await customerPickup(req.scope, req.params.id!, req.auth_context.actor_id) })
}
