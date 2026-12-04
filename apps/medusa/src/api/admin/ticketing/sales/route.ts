import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId, ticketingDb } from "../../../../ticketing"
import { sales } from "../../../../ticketing-catalog"
import { page, queryString } from "../../../ticketing-input"
import { holdJson, type TicketingSaleListResponse } from "../../../ticketing-output"

// GET /admin/ticketing/sales?session_id=&channel=&staff_user_id=&promoter_id=&limit=&offset=
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const { limit, offset } = page(req.query)
  const result = await sales(ticketingDb(req.scope), businessId, {
    sessionId: queryString(req.query, "session_id"),
    channel: queryString(req.query, "channel", 20),
    staffUserId: queryString(req.query, "staff_user_id"),
    promoterId: queryString(req.query, "promoter_id"),
    limit,
    offset,
  })
  res.json({ sales: result.sales.map(holdJson), count: result.count, limit, offset } satisfies TicketingSaleListResponse)
}
