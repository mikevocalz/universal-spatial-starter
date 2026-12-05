import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { restaurant } from "../../../../../restaurant"
import type { Ticket } from "../../../../../modules/restaurant/service"
import { customerTicketView } from "../../../../../modules/restaurant/views"
import { completedCartOrder } from "../../completed-cart-order"

// GET /store/carts/:id/kitchen-status: where the kitchen is with the order this
// bag became. Same access rule as checkout-status (../../completed-cart-order.ts).
// `kitchen` is null until the kitchen has the order (a moment after checkout).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.set("Cache-Control", "private, no-store")
  const { orderId } = await completedCartOrder(req, req.params.id)
  const service = restaurant(req.scope)
  const [ticket] = (await service.listKitchenTickets({ order_id: orderId })) as unknown as Ticket[]
  res.json({ kitchen: ticket ? customerTicketView(ticket, await service.ticketItems([ticket.id])) : null })
}
