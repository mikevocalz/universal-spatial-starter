import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { body, id, invalid } from "../../../../../b2b/http"
import { currentVendor } from "../../../../../marketplace/http"
import { fulfillVendorLines } from "../../../../../marketplace/vendor-orders"

// POST /vendors/orders/:id/fulfillments { items: [{ id, quantity }] }: the
// vendor ships some of its own lines; other vendors ship theirs separately.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const vendor = await currentVendor(req)
  const raw = body(req).items
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 100) throw invalid("items lists the lines to ship.")
  const items = raw.map((item) => {
    const line = item as { id?: unknown; quantity?: unknown } | null
    const quantity = line?.quantity
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1) throw invalid("Each quantity is a whole number from 1.")
    return { id: id(line?.id, "items[].id"), quantity }
  })
  res.status(201).json(await fulfillVendorLines(req.scope, vendor.id, req.params.id!, items))
}
