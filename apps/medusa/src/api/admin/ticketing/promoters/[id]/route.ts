import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { staffBusinessId, ticketingDb } from "../../../../../ticketing"
import { deletePromoter, promoter, updatePromoter, type PromoterInput } from "../../../../../ticketing-catalog"
import { body, optionalInt, optionalString } from "../../../../ticketing-input"
import type { TicketingPromoterResponse } from "../../../../ticketing-output"

// GET /admin/ticketing/promoters/:id
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  res.json({ promoter: await promoter(ticketingDb(req.scope), businessId, req.params.id ?? "") } satisfies TicketingPromoterResponse)
}

// POST /admin/ticketing/promoters/:id { name?, tracking_code?, contact_email?, commission_bps? }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const update: PromoterInput = {}
  const name = optionalString(input, "name", 200)
  const code = optionalString(input, "tracking_code", 40)
  if (name) update.name = name
  if (code) update.tracking_code = code
  if ("contact_email" in input) update.contact_email = optionalString(input, "contact_email")
  if ("commission_bps" in input) update.commission_bps = input.commission_bps === null ? null : optionalInt(input, "commission_bps", 0, 10_000)
  res.json({ promoter: await updatePromoter(req.scope, businessId, req.params.id ?? "", update) } satisfies TicketingPromoterResponse)
}

// DELETE /admin/ticketing/promoters/:id: past sales keep their credit.
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const id = req.params.id ?? ""
  await deletePromoter(req.scope, businessId, id)
  res.json({ id, deleted: true })
}
