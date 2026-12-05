import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { assertStaffLocation, notFound, restaurant } from "../../../../../restaurant"
import { checkLocationFields } from "../route"

// POST /admin/restaurant/locations/:id { name?, fulfillment_modes?, default_prep_minutes?, accepting_orders? }:
// pausing a kitchen (accepting_orders false) stops new checkouts for it; orders already in its queue stay.
export async function POST(req: AuthenticatedMedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  const id = req.params.id!
  await assertStaffLocation(req.scope, req.auth_context.actor_id, id)
  const service = restaurant(req.scope)
  if (!((await service.listRestaurantLocations({ id })) as unknown[]).length) throw notFound("Location not found")
  const location = await service.updateRestaurantLocations({ id, ...checkLocationFields(req.body ?? {}, true) })
  res.json({ location })
}
