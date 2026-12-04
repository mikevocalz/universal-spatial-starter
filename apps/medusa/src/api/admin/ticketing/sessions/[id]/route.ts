import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId, ticketingDb } from "../../../../../ticketing"
import { session, updateSession } from "../../../../../ticketing-catalog"
import { body, optionalDate, optionalInt, optionalString } from "../../../../ticketing-input"
import type { TicketingSessionResponse } from "../../../../ticketing-output"

// GET /admin/ticketing/sessions/:id
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  res.json({ session: await session(ticketingDb(req.scope), businessId, req.params.id ?? "") } satisfies TicketingSessionResponse)
}

// POST /admin/ticketing/sessions/:id { starts_at?, ends_at?, capacity?, sales_close_at?, status? }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const updated = await updateSession(req.scope, businessId, req.params.id ?? "", {
    startsAt: optionalDate(input, "starts_at") ?? undefined,
    endsAt: optionalDate(input, "ends_at") ?? undefined,
    capacity: optionalInt(input, "capacity", 0, 100_000),
    salesCloseAt: optionalDate(input, "sales_close_at"),
    status: optionalString(input, "status", 20) ?? undefined,
  })
  res.json({ session: updated } satisfies TicketingSessionResponse)
}
