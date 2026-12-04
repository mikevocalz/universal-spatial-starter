import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId } from "../../../../ticketing"
import { createEvent, events } from "../../../../ticketing-catalog"
import { addOnKinds, body, optionalString, page, queryString, requiredId, requiredString } from "../../../ticketing-input"
import type { TicketingEventListResponse, TicketingEventResponse } from "../../../ticketing-output"

// GET /admin/ticketing/events?status=&limit=&offset=
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const { limit, offset } = page(req.query)
  const found = await events(req.scope, businessId, { status: queryString(req.query, "status"), limit, offset })
  res.json({ events: found.events, count: found.count, limit, offset } satisfies TicketingEventListResponse)
}

// POST /admin/ticketing/events { venue_id, title, kind, description?, status?, add_ons? }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const event = await createEvent(req.scope, businessId, {
    venueId: requiredId(input, "venue_id"),
    title: requiredString(input, "title", 200),
    kind: requiredString(input, "kind", 40),
    description: optionalString(input, "description", 2000),
    status: optionalString(input, "status", 20),
    addOns: addOnKinds(input) ?? [],
  })
  res.status(201).json({ event } satisfies TicketingEventResponse)
}
