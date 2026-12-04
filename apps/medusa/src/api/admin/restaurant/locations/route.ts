import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"

import { restaurant, staffLocations } from "../../../../restaurant"
import { isFulfillmentMode } from "../../../../modules/restaurant/menu"
import { type Location, toLocation } from "../../../../modules/restaurant/service"

export function checkLocationFields(body: { name?: unknown; fulfillment_modes?: unknown; default_prep_minutes?: unknown; accepting_orders?: unknown }, partial: boolean) {
  const out: Record<string, unknown> = {}
  if (body.name !== undefined || !partial) {
    if (typeof body.name !== "string" || !body.name.trim() || body.name.length > 80) throw new MedusaError(MedusaError.Types.INVALID_DATA, "name is required (at most 80 characters).")
    out.name = body.name.trim()
  }
  if (body.fulfillment_modes !== undefined || !partial) {
    const modes = body.fulfillment_modes
    if (!Array.isArray(modes) || !modes.length || !modes.every(isFulfillmentMode)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "fulfillment_modes must list dine_in, takeout, pickup, curbside or delivery.")
    }
    out.fulfillment_modes = [...new Set(modes)]
  }
  if (body.default_prep_minutes !== undefined) {
    const minutes = body.default_prep_minutes
    if (!Number.isInteger(minutes) || (minutes as number) < 1 || (minutes as number) > 24 * 60) throw new MedusaError(MedusaError.Types.INVALID_DATA, "default_prep_minutes must be whole minutes.")
    out.default_prep_minutes = minutes
  }
  if (body.accepting_orders !== undefined) {
    if (typeof body.accepting_orders !== "boolean") throw new MedusaError(MedusaError.Types.INVALID_DATA, "accepting_orders must be true or false.")
    out.accepting_orders = body.accepting_orders
  }
  return out
}

// GET /admin/restaurant/locations: the kitchens this staff member may see.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const allowed = await staffLocations(req.scope, req.auth_context.actor_id)
  const locations = (await restaurant(req.scope).listRestaurantLocations(allowed ? { id: allowed } : {}, { order: { name: "ASC" } })).map(toLocation)
  res.json({ locations })
}

// POST /admin/restaurant/locations { stock_location_id, name, fulfillment_modes, default_prep_minutes? }:
// make a Medusa stock location a kitchen.
export async function POST(req: AuthenticatedMedusaRequest<{ stock_location_id?: unknown; name?: unknown; fulfillment_modes?: unknown; default_prep_minutes?: unknown; accepting_orders?: unknown }>, res: MedusaResponse) {
  const body = req.body ?? {}
  if (typeof body.stock_location_id !== "string") throw new MedusaError(MedusaError.Types.INVALID_DATA, "stock_location_id is required.")
  await req.scope.resolve(Modules.STOCK_LOCATION).retrieveStockLocation(body.stock_location_id).catch(() => {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "That stock location does not exist.")
  })
  const service = restaurant(req.scope)
  if (((await service.listRestaurantLocations({ stock_location_id: body.stock_location_id })) as unknown[]).length) {
    throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "That stock location is already a kitchen.")
  }
  const location = await service.createRestaurantLocations({ stock_location_id: body.stock_location_id, ...checkLocationFields(body, false) } as never)
  res.status(201).json({ location })
}
