import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { holdForCart } from "../../../../ticketing-online"
import { body, optionalString, requiredId, ticketRequests } from "../../../ticketing-input"
import { holdJson } from "../../../ticketing-output"
import type { TicketingHoldResponse } from "../../../ticketing-output"

// POST /store/ticketing/holds { cart_id, session_id, tickets, promoter_code? }: holds tickets
// for this bag and adds them as lines. The hold lasts 15 minutes; checkout
// confirms it. The cart id is the bearer of access, as on Medusa's own store
// cart routes.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const input = body(req)
  const hold = await holdForCart(req.scope, {
    cartId: requiredId(input, "cart_id"),
    sessionId: requiredId(input, "session_id"),
    tickets: ticketRequests(input),
    promoterCode: optionalString(input, "promoter_code", 40),
  })
  res.status(201).json({ hold: holdJson(hold) } satisfies TicketingHoldResponse)
}
