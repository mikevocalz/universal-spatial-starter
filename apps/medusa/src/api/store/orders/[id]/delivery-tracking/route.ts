import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { trackingView } from "../../../../../delivery/views"

// GET /store/orders/:id/delivery-tracking: the customer's tracking timeline.
// Only the customer who placed the order (middleware: requireOrderOwner).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ deliveries: await trackingView(req.scope, req.params.id!) })
}
