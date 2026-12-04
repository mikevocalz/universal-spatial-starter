import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { availability } from "../../../../../../modules/ticketing/capacity"
import { sessionBusinessId, ticketingDb } from "../../../../../../ticketing"
import type { TicketingStoreAvailabilityResponse } from "../../../../../ticketing-output"

// GET /store/ticketing/sessions/:id/availability: tickets left per type.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const db = ticketingDb(req.scope)
  const sessionId = req.params.id ?? ""
  const left = await availability(db, await sessionBusinessId(db, sessionId), sessionId, new Date(), { sellableOnly: true })
  res.json({ ticket_types: left.map((a) => ({ id: a.ticketTypeId, remaining_tickets: a.remainingTickets })) } satisfies TicketingStoreAvailabilityResponse)
}
