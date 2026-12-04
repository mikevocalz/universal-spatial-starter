import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { holdTickets } from "../../../../modules/ticketing/capacity"
import { addOnPrices, BOX_OFFICE_HOLD_SECONDS, defaultRegion, staffBusinessId, ticketingDb, ticketTypePrices } from "../../../../ticketing"
import { addOnRequests, body, optionalString, requiredId, ticketRequests } from "../../../ticketing-input"
import { holdJson } from "../../../ticketing-output"

// POST /admin/ticketing/holds: the box office holds tickets (and add-ons)
// for the buyer at the counter while the card is taken.
// { session_id, tickets: [{ ticket_type_id, quantity, seat_ids? }], add_ons?: [{ variant_id, quantity }], email?, stock_location_id? }
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { businessId, userId } = await staffBusinessId(req)
  const input = body(req)
  const sessionId = requiredId(input, "session_id")
  const tickets = ticketRequests(input)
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
  })
  res.status(201).json({ hold: holdJson(hold) })
}
