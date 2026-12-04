import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { currentVendor } from "../../../../marketplace/http"
import { retrieveVendorOrder } from "../../../../marketplace/vendor-orders"

// GET /vendors/orders/:id: the vendor's part of one order.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const vendor = await currentVendor(req)
  res.set("Cache-Control", "no-store")
  res.json({ order: await retrieveVendorOrder(req.scope, vendor.id, req.params.id!) })
}
