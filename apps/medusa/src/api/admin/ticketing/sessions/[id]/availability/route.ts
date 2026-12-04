import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { availability } from "../../../../../../modules/ticketing/capacity"
import { staffBusinessId, ticketingDb } from "../../../../../../ticketing"
import type { TicketingAdminAvailabilityResponse } from "../../../../../ticketing-output"

// GET /admin/ticketing/sessions/:id/availability: what is left per ticket type,
// counting online carts and box-office holds alike.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const left = await availability(ticketingDb(req.scope), businessId, req.params.id ?? "")
  res.json({ ticket_types: left.map((a) => ({ id: a.ticketTypeId, remaining_people: a.remainingPeople, remaining_tickets: a.remainingTickets })) } satisfies TicketingAdminAvailabilityResponse)
}
