import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId, ticketingDb } from "../../../../../../ticketing"
import { attendees } from "../../../../../../ticketing-catalog"
import { page, queryString } from "../../../../../ticketing-input"
import type { TicketingAttendeeListResponse } from "../../../../../ticketing-output"

// GET /admin/ticketing/sessions/:id/attendees?q=&status=&limit=&offset=
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const result = await attendees(ticketingDb(req.scope), businessId, req.params.id ?? "", {
    q: queryString(req.query, "q", 200),
    status: queryString(req.query, "status", 20),
    ...page(req.query),
  })
  res.json(result satisfies TicketingAttendeeListResponse)
}
