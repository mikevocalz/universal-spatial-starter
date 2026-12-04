import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { holdTickets } from "../../../../modules/ticketing/capacity"
import { holdForCart } from "../../../../ticketing-online"
import { addOnPrices, BOX_OFFICE_HOLD_SECONDS, defaultRegion, staffBusinessId, ticketingDb, ticketTypePrices } from "../../../../ticketing"
import { addOnRequests, body, optionalString, requiredId, ticketRequests } from "../../../ticketing-input"
import { holdJson } from "../../../ticketing-output"
import type { TicketingHoldResponse } from "../../../ticketing-output"

// POST /admin/ticketing/holds: the box office holds tickets for the buyer at
// the counter.
// { session_id, tickets: [{ ticket_type_id, quantity, seat_ids? }], cart_id?, add_ons?, email?, stock_location_id? }
//
// With cart_id (a Square POS cart), the tickets become lines of that cart and
// the POS checkout pays for them through the merchant's Square binding; the
// cart's completion issues the tickets. Add-ons are then ordinary cart lines.
// Without cart_id, the hold carries its add-ons and is paid through
// POST /admin/ticketing/holds/:id/checkout.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId, userId } = await staffBusinessId(req)
  const input = body(req)
  const sessionId = requiredId(input, "session_id")
  const tickets = ticketRequests(input)
  const cartId = optionalString(input, "cart_id", 128)
  if (cartId) {
    const hold = await holdForCart(req.scope, {
      cartId,
      sessionId,
      tickets,
      channel: "box_office",
      businessId,
      staffUserId: userId,
      holdSeconds: BOX_OFFICE_HOLD_SECONDS,
      promoterId: optionalString(input, "promoter_id", 128),
    })
    res.status(201).json({ hold: holdJson(hold) } satisfies TicketingHoldResponse)
    return
  }
  const db = ticketingDb(req.scope)
  const region = await defaultRegion(req.scope)
  const hold = await holdTickets(db, {
    businessId,
    sessionId,
    channel: "box_office",
    tickets,
    prices: await ticketTypePrices(req.scope, db, tickets.map((t) => t.ticketTypeId), region),
    addOns: await addOnPrices(req.scope, addOnRequests(input), region),
    holdSeconds: BOX_OFFICE_HOLD_SECONDS,
    staffUserId: userId,
    stockLocationId: optionalString(input, "stock_location_id", 128),
    email: optionalString(input, "email"),
    promoterId: optionalString(input, "promoter_id", 128),
  })
  res.status(201).json({ hold: holdJson(hold) } satisfies TicketingHoldResponse)
}
