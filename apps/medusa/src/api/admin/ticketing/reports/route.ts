import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { isReportGroup, REPORT_GROUPS, salesReport } from "../../../../modules/ticketing/reports"
import { staffBusinessId, ticketingDb } from "../../../../ticketing"
import type { TicketingReportResponse } from "../../../ticketing-output"

function dateParam(value: unknown, name: string): Date | undefined {
  if (value === undefined) return undefined
  const parsed = typeof value === "string" ? new Date(value) : new Date(Number.NaN)
  if (Number.isNaN(parsed.getTime())) throw new MedusaError(MedusaError.Types.INVALID_DATA, `${name} must be an ISO date.`)
  return parsed
}

// GET /admin/ticketing/reports?group_by=event|venue|staff|location|channel|promoter&from=&to=
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const group = req.query.group_by ?? "event"
  if (!isReportGroup(group)) throw new MedusaError(MedusaError.Types.INVALID_DATA, `group_by must be one of ${REPORT_GROUPS.join(", ")}.`)
  const rows = await salesReport(ticketingDb(req.scope), businessId, group, { from: dateParam(req.query.from, "from"), to: dateParam(req.query.to, "to") })
  res.json({
    group_by: group,
    rows: rows.map((r) => ({
      key: r.key,
      label: r.label,
      tickets_sold: r.ticketsSold,
      tickets_refunded: r.ticketsRefunded,
      tickets_admitted: r.ticketsAdmitted,
      people: r.people,
      gross_minor: r.grossMinor,
      refunded_minor: r.refundedMinor,
      ...(r.commissionMinor !== undefined ? { commission_minor: r.commissionMinor } : {}),
    })),
  } satisfies TicketingReportResponse)
}
