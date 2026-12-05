import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { body, id } from "../../../../../../b2b/http"
import { assignProducts } from "../../../../../../marketplace/vendors"

// POST /admin/marketplace/vendors/:id/products { product_ids }: the vendor
// now owns these products. One that belongs to another vendor is refused.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const raw = body(req).product_ids
  const productIds = Array.isArray(raw) && raw.length > 0 && raw.length <= 100 ? raw.map((p) => id(p, "product_ids")) : id(undefined, "product_ids")
  res.json({ product_ids: await assignProducts(req.scope, req.params.id!, [...new Set(productIds as string[])]) })
}
