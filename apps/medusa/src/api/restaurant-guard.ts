import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { restaurantEnabled } from "../modules/restaurant/feature"

/**
 * Restaurant and kitchen routes answer only for a deployment configured as a
 * restaurant (src/modules/restaurant/feature.ts). Otherwise they answer 404,
 * the same as a route that does not exist.
 */
export function requireRestaurant() {
  return (_req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    if (!restaurantEnabled()) return next(new MedusaError(MedusaError.Types.NOT_FOUND, "Not found"))
    next()
  }
}
