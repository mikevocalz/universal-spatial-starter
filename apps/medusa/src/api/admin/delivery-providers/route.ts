import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { providerAvailability } from "../../../modules/delivery-providers/config"

// GET /admin/delivery-providers — provider setup status: which providers this
// process offers, in which mode, and which settings (names, never values) are missing.
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ providers: providerAvailability() })
}
