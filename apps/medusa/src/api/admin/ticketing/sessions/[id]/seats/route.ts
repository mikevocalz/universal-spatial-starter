import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId, ticketingDb } from "../../../../../../ticketing"
import { seatMap } from "../../../../../../ticketing-catalog"
import type { TicketingSeatMapResponse } from "../../../../../ticketing-output"

// GET /admin/ticketing/sessions/:id/seats: every reserved seat as available, held or sold.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  res.json((await seatMap(ticketingDb(req.scope), businessId, req.params.id ?? "")) satisfies TicketingSeatMapResponse)
}
