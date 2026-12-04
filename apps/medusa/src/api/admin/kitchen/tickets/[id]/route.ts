import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { assertStaffLocation, notFound, restaurant } from "../../../../../restaurant"
import type { Ticket, TicketEvent } from "../../../../../modules/restaurant/service"
import { staffTicketView } from "../../../../../modules/restaurant/views"

// GET /admin/kitchen/tickets/:id: one ticket with its timeline.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = restaurant(req.scope)
  const [ticket] = (await service.listKitchenTickets({ id: req.params.id! })) as unknown as Ticket[]
  if (!ticket) throw notFound("Ticket not found")
  await assertStaffLocation(req.scope, req.auth_context.actor_id, ticket.location_id)
  const events = (await service.listKitchenTicketEvents({ ticket_id: ticket.id }, { order: { created_at: "ASC" } })) as unknown as TicketEvent[]
  res.set("Cache-Control", "no-store")
  res.json({
    ticket: staffTicketView(ticket, await service.ticketItems([ticket.id])),
    events: events.map((e) => ({ action: e.action, from_status: e.from_status, to_status: e.to_status, actor_id: e.actor_id, at: new Date(e.created_at).toISOString() })),
  })
}
