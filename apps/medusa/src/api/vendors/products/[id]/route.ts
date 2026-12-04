import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { currentVendor } from "../../../../marketplace/http"
import { VENDOR_PRODUCT_FIELDS, vendorProductIds } from "../../../../marketplace/vendors"

// GET /vendors/products/:id: one of the vendor's products. Another vendor's
// product answers as if it did not exist.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const vendor = await currentVendor(req)
  const id = req.params.id!
  if (!(await vendorProductIds(req.scope, vendor.id)).includes(id)) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found.")
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "product", fields: VENDOR_PRODUCT_FIELDS, filters: { id } })
  res.set("Cache-Control", "no-store")
  res.json({ product: data[0] })
}
