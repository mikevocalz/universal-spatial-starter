import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { holdTickets, upgradeQuote } from "../../../../modules/ticketing/capacity"
import { BOX_OFFICE_HOLD_SECONDS, defaultRegion, staffBusinessId, ticketingDb, ticketTypePrices } from "../../../../ticketing"
import { body, optionalString, requiredId } from "../../../ticketing-input"
import { holdJson } from "../../../ticketing-output"
import type { TicketingHoldResponse } from "../../../ticketing-output"

// POST /admin/ticketing/upgrades { credential_id, ticket_type_id, seat_id?, email? }
// Holds one ticket of the better type, priced at the difference. Paying it
// through POST /admin/ticketing/holds/:id/checkout issues the new ticket,
// revokes the old one and returns its place to sale.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId, userId } = await staffBusinessId(req)
  const input = body(req)
  const db = ticketingDb(req.scope)
  const quote = await upgradeQuote(db, businessId, requiredId(input, "credential_id"), requiredId(input, "ticket_type_id"))
  const seatId = optionalString(input, "seat_id", 128)
  const region = await defaultRegion(req.scope)
  const prices = await ticketTypePrices(req.scope, db, [quote.fromTypeId, quote.toTypeId], region)
  const from = prices.get(quote.fromTypeId)
  const to = prices.get(quote.toTypeId)
  if (!from || !to) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "These ticket types have no price in this region yet.")
  if (to.unitAmountMinor < from.unitAmountMinor) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "An upgrade must cost at least as much as the current ticket. Refund and resell instead.")
  }
  const hold = await holdTickets(db, {
    businessId,
    sessionId: quote.sessionId,
    channel: "box_office",
    tickets: [{ ticketTypeId: quote.toTypeId, quantity: 1, seatIds: seatId ? [seatId] : undefined }],
    prices: new Map([[quote.toTypeId, { unitAmountMinor: to.unitAmountMinor - from.unitAmountMinor, currencyCode: to.currencyCode }]]),
    holdSeconds: BOX_OFFICE_HOLD_SECONDS,
    staffUserId: userId,
    email: optionalString(input, "email"),
    upgradeOfReservationId: quote.reservationId,
  })
  res.status(201).json({ hold: holdJson(hold) } satisfies TicketingHoldResponse)
}
