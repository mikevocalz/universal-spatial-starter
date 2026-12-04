import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { providerAvailability } from "../../../fulfillment-providers"

// GET /admin/delivery-providers — delivery setup status: which providers this
// process offers and which settings (names, never values) are missing.
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ providers: providerAvailability() })
}
