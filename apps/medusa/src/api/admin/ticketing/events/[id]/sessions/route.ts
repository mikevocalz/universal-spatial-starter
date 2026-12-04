import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId } from "../../../../../../ticketing"
import { createSession } from "../../../../../../ticketing-catalog"
import { body, optionalDate, requiredDate, requiredInt } from "../../../../../ticketing-input"
import type { TicketingSessionResponse } from "../../../../../ticketing-output"

// POST /admin/ticketing/events/:id/sessions { starts_at, ends_at, capacity, sales_close_at? }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const session = await createSession(req.scope, businessId, req.params.id ?? "", {
    startsAt: requiredDate(input, "starts_at"),
    endsAt: requiredDate(input, "ends_at"),
    capacity: requiredInt(input, "capacity", 0, 100_000),
    salesCloseAt: optionalDate(input, "sales_close_at") ?? null,
  })
  res.status(201).json({ session } satisfies TicketingSessionResponse)
}
