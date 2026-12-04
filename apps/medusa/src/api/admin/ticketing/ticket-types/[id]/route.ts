import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId } from "../../../../../ticketing"
import { updateTicketType } from "../../../../../ticketing-catalog"
import { body, optionalIdList, optionalInt, optionalString } from "../../../../ticketing-input"
import type { TicketingTicketTypeResponse } from "../../../../ticketing-output"

// POST /admin/ticketing/ticket-types/:id { name?, price_minor?, allotment?, refund_policy?, upgrade_to? }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const ticketType = await updateTicketType(req.scope, businessId, req.params.id ?? "", {
    name: optionalString(input, "name", 120) ?? undefined,
    priceMinor: optionalInt(input, "price_minor", 0, 10_000_000),
    allotment: optionalInt(input, "allotment", 0, 100_000),
    refundPolicy: optionalString(input, "refund_policy", 20) ?? undefined,
    upgradeTo: optionalIdList(input, "upgrade_to"),
  })
  res.json({ ticket_type: ticketType } satisfies TicketingTicketTypeResponse)
}
