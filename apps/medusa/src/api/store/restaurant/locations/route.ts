import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { restaurant } from "../../../../restaurant"
import { type Location, toLocation } from "../../../../modules/restaurant/service"

// GET /store/restaurant/locations: the kitchens a shopper can order from.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const locations = (await restaurant(req.scope).listRestaurantLocations({}, { order: { name: "ASC" } })).map(toLocation)
  res.json({
    locations: locations.map((l) => ({
      id: l.id,
      name: l.name,
      fulfillment_modes: l.fulfillment_modes,
      accepting_orders: l.accepting_orders,
      default_prep_minutes: l.default_prep_minutes,
    })),
  })
}
