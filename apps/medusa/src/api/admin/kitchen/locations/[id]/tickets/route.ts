import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { assertStaffLocation, notFound, restaurant } from "../../../../../../restaurant"
import { ACTIVE_STATUSES } from "../../../../../../modules/restaurant/kitchen-state"
import type { Location, Ticket } from "../../../../../../modules/restaurant/service"
import { staffTicketView } from "../../../../../../modules/restaurant/views"

// GET /admin/kitchen/locations/:id/tickets?scope=active|done: one kitchen's
// queue, oldest first. Active is what is still to be made or handed over;
// done is the last 50 finished tickets.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const id = req.params.id!
  await assertStaffLocation(req.scope, req.auth_context.actor_id, id)
  const service = restaurant(req.scope)
  const [location] = (await service.listRestaurantLocations({ id })) as unknown as Location[]
  if (!location) throw notFound("Location not found")
  const done = (req.query as { scope?: string }).scope === "done"
  const tickets = (await service.listKitchenTickets(
    { location_id: id, status: done ? ["handed_off", "rejected", "cancelled"] : [...ACTIVE_STATUSES] },
    done ? { order: { updated_at: "DESC" }, take: 50 } : { order: { received_at: "ASC" }, take: 200 },
  )) as unknown as Ticket[]
  const items = await service.ticketItems(tickets.map((t) => t.id))
  res.set("Cache-Control", "no-store")
  res.json({
    location: { id: location.id, name: location.name, accepting_orders: location.accepting_orders },
    tickets: tickets.map((t) => staffTicketView(t, items.filter((i) => i.ticket_id === t.id))),
  })
}
