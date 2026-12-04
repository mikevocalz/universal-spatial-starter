import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { getHold, releaseHold } from "../../../../../modules/ticketing/capacity"
import { staffBusinessId, ticketingDb } from "../../../../../ticketing"
import { holdJson } from "../../../../ticketing-output"
import type { TicketingHoldResponse } from "../../../../ticketing-output"

// GET /admin/ticketing/holds/:id: a hold of the staff member's business.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  res.json({ hold: holdJson(await getHold(ticketingDb(req.scope), businessId, req.params.id ?? "")) } satisfies TicketingHoldResponse)
}

// DELETE /admin/ticketing/holds/:id: the buyer walked away; the places go back on sale now.
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  res.json({ hold: holdJson(await releaseHold(ticketingDb(req.scope), businessId, req.params.id ?? "")) } satisfies TicketingHoldResponse)
}
