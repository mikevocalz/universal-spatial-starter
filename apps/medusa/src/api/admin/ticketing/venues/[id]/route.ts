import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId, ticketingDb } from "../../../../../ticketing"
import { updateVenue, venue } from "../../../../../ticketing-catalog"
import { body, optionalString } from "../../../../ticketing-input"
import type { TicketingVenueResponse } from "../../../../ticketing-output"

// GET /admin/ticketing/venues/:id
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  res.json({ venue: await venue(ticketingDb(req.scope), businessId, req.params.id ?? "") } satisfies TicketingVenueResponse)
}

// POST /admin/ticketing/venues/:id { name?, address?, time_zone?, stock_location_id? }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const update: { name?: string; address?: string | null; time_zone?: string; stock_location_id?: string | null } = {}
  const name = optionalString(input, "name", 200)
  const timeZone = optionalString(input, "time_zone", 64)
  if (name) update.name = name
  if (timeZone) update.time_zone = timeZone
  if ("address" in input) update.address = optionalString(input, "address", 500)
  if ("stock_location_id" in input) update.stock_location_id = optionalString(input, "stock_location_id", 128)
  res.json({ venue: await updateVenue(req.scope, businessId, req.params.id ?? "", update) } satisfies TicketingVenueResponse)
}
