import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { staffBusinessId, ticketingDb } from "../../../../ticketing"
import { createVenue, venues, type SectionInput } from "../../../../ticketing-catalog"
import { body, optionalString, requiredInt, requiredString } from "../../../ticketing-input"
import type { TicketingVenueListResponse, TicketingVenueResponse } from "../../../ticketing-output"

// GET /admin/ticketing/venues
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  res.json({ venues: await venues(ticketingDb(req.scope), businessId) } satisfies TicketingVenueListResponse)
}

function sections(value: unknown): SectionInput[] {
  if (!Array.isArray(value) || !value.length || value.length > 20) throw new MedusaError(MedusaError.Types.INVALID_DATA, "sections must list 1 to 20 sections.")
  return value.map((entry, i) => {
    const item: Record<string, unknown> = typeof entry === "object" && entry !== null ? { ...entry } : {}
    const name = requiredString(item, "name", 120)
    if (item.kind === "general_admission") return { name, kind: "general_admission", capacity: requiredInt(item, "capacity", 1, 100_000) }
    if (item.kind !== "reserved") throw new MedusaError(MedusaError.Types.INVALID_DATA, `sections[${i}].kind must be general_admission or reserved.`)
    const rows = item.rows
    if (!Array.isArray(rows) || !rows.length || rows.length > 100 || rows.some((r) => typeof r !== "string" || !r || r.length > 8)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `sections[${i}].rows must list 1 to 100 row labels.`)
    }
    return { name, kind: "reserved", rows: rows.filter((r): r is string => typeof r === "string"), seatsPerRow: requiredInt(item, "seats_per_row", 1, 200) }
  })
}

// POST /admin/ticketing/venues { name, address?, time_zone, stock_location_id?, sections }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const venue = await createVenue(req.scope, businessId, {
    name: requiredString(input, "name", 200),
    address: optionalString(input, "address", 500),
    timeZone: requiredString(input, "time_zone", 64),
    stockLocationId: optionalString(input, "stock_location_id", 128),
    sections: sections(input.sections),
  })
  res.status(201).json({ venue } satisfies TicketingVenueResponse)
}
