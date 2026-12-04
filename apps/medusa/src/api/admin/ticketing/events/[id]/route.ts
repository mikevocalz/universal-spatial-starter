import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId } from "../../../../../ticketing"
import { event, updateEvent } from "../../../../../ticketing-catalog"
import { addOnKinds, body, optionalString } from "../../../../ticketing-input"
import type { TicketingEventResponse } from "../../../../ticketing-output"

// GET /admin/ticketing/events/:id
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  res.json({ event: await event(req.scope, businessId, req.params.id ?? "") } satisfies TicketingEventResponse)
}

// POST /admin/ticketing/events/:id { title?, status?, add_ons? }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const updated = await updateEvent(req.scope, businessId, req.params.id ?? "", {
    title: optionalString(input, "title", 200) ?? undefined,
    status: optionalString(input, "status", 20) ?? undefined,
    addOns: addOnKinds(input),
  })
  res.json({ event: updated } satisfies TicketingEventResponse)
}
