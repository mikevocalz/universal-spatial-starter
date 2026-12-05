import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http"

import type { VendorRow } from "../modules/marketplace/service"
import { vendorForActor } from "./vendors"

/** The vendor the request's vendor token acts for. */
export function currentVendor(req: AuthenticatedMedusaRequest): Promise<VendorRow> {
  return vendorForActor(req.scope, req.auth_context?.actor_type === "vendor" ? req.auth_context.actor_id : undefined)
}
