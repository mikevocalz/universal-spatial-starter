import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { currentVendor } from "../../../marketplace/http"
import { listVendorOrders } from "../../../marketplace/vendor-orders"

// GET /vendors/orders: orders with the vendor's lines, showing only those lines.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const vendor = await currentVendor(req)
  res.set("Cache-Control", "no-store")
  res.json({ orders: await listVendorOrders(req.scope, vendor.id) })
}
