// POST /store/identity/orders/:id/pickup/arrived: a curbside customer says
// they are outside. Saying it twice changes nothing.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { advancePickup } from "../../../../../../../pickup"
import { customerPickup } from "../../../../../../../pickup-store"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const pickup = await customerPickup(req.scope, req.params.id!, req.auth_context.actor_id)
  await advancePickup(req.scope, pickup.id, "arrived")
  res.json({ pickup: await customerPickup(req.scope, req.params.id!, req.auth_context.actor_id) })
}
