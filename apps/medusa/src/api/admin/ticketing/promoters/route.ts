import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId, ticketingDb } from "../../../../ticketing"
import { createPromoter, promoters } from "../../../../ticketing-catalog"
import { body, optionalInt, optionalString, requiredString } from "../../../ticketing-input"
import type { TicketingPromoterListResponse, TicketingPromoterResponse } from "../../../ticketing-output"

// GET /admin/ticketing/promoters
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  res.json({ promoters: await promoters(ticketingDb(req.scope), businessId) } satisfies TicketingPromoterListResponse)
}

// POST /admin/ticketing/promoters { name, tracking_code, contact_email?, commission_bps? }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const promoter = await createPromoter(req.scope, businessId, {
    name: requiredString(input, "name", 200),
    tracking_code: requiredString(input, "tracking_code", 40),
    contact_email: optionalString(input, "contact_email"),
    commission_bps: input.commission_bps === null ? null : optionalInt(input, "commission_bps", 0, 10_000),
  })
  res.status(201).json({ promoter } satisfies TicketingPromoterResponse)
}
