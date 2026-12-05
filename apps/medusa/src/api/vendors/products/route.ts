import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { currentVendor } from "../../../marketplace/http"
import { VENDOR_PRODUCT_FIELDS, vendorProductIds } from "../../../marketplace/vendors"

// GET /vendors/products: the vendor's own products only.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const vendor = await currentVendor(req)
  const ids = await vendorProductIds(req.scope, vendor.id)
  res.set("Cache-Control", "no-store")
  if (!ids.length) return res.json({ products: [] })
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: VENDOR_PRODUCT_FIELDS, filters: { id: ids } })
  res.json({ products: data })
}
