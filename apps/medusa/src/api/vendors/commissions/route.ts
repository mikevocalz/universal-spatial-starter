import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { entriesFor } from "../../../marketplace/ledger"
import { currentVendor } from "../../../marketplace/http"

// GET /vendors/commissions: the vendor's own ledger entries. A record of
// what is owed, not a balance that can be paid out.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const vendor = await currentVendor(req)
  res.set("Cache-Control", "no-store")
  res.json({ entries: await entriesFor(req.scope, { vendor_id: vendor.id }) })
}
