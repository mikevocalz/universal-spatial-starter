import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId } from "../../../../../../ticketing"
import { createTicketType } from "../../../../../../ticketing-catalog"
import { body, optionalIdList, optionalInt, optionalString, requiredId, requiredInt, requiredString } from "../../../../../ticketing-input"
import type { TicketingTicketTypeResponse } from "../../../../../ticketing-output"

// POST /admin/ticketing/sessions/:id/ticket-types
// { section_id, name, kind, price_minor, admits?, allotment, refund_policy?, upgrade_to? }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const ticketType = await createTicketType(req.scope, businessId, req.params.id ?? "", {
    sectionId: requiredId(input, "section_id"),
    name: requiredString(input, "name", 120),
    kind: requiredString(input, "kind", 40),
    priceMinor: requiredInt(input, "price_minor", 0, 10_000_000),
    admits: optionalInt(input, "admits", 1, 100) ?? 1,
    allotment: requiredInt(input, "allotment", 0, 100_000),
    refundPolicy: optionalString(input, "refund_policy", 20) ?? "restock",
    upgradeTo: optionalIdList(input, "upgrade_to") ?? [],
  })
  res.status(201).json({ ticket_type: ticketType } satisfies TicketingTicketTypeResponse)
}
