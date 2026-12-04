// Sales reporting for one business: tickets sold, refunded and admitted, and
// money in, grouped by event, venue, staff member, location or channel. Only
// confirmed sales count; holds that lapsed or were released never do.
import { MedusaError } from "@medusajs/framework/utils"

import { int, nullableText, type Sql } from "./sql"

export const REPORT_GROUPS = ["event", "venue", "staff", "location", "channel", "promoter"] as const
export type ReportGroup = (typeof REPORT_GROUPS)[number]

export type ReportRow = {
  key: string | null
  label: string | null
  ticketsSold: number
  ticketsRefunded: number
  ticketsAdmitted: number
  people: number
  grossMinor: number
  refundedMinor: number
  /** promoter only: (gross - refunded) x commission_bps / 10000, rounded down. */
  commissionMinor?: number
}

const GROUPS: Record<ReportGroup, { key: string; label: string }> = {
  event: { key: "e.id", label: "e.title" },
  venue: { key: "v.id", label: "v.name" },
  staff: { key: "h.staff_user_id", label: "h.staff_user_id" },
  location: { key: "coalesce(h.stock_location_id, v.stock_location_id)", label: "coalesce(h.stock_location_id, v.stock_location_id)" },
  channel: { key: "h.channel", label: "h.channel" },
  promoter: { key: "h.promoter_id", label: "p.name" },
}

export function isReportGroup(value: unknown): value is ReportGroup {
  return typeof value === "string" && (REPORT_GROUPS as readonly string[]).includes(value)
}

export async function salesReport(db: Sql, businessId: string, group: ReportGroup, range: { from?: Date; to?: Date } = {}): Promise<ReportRow[]> {
  const g = GROUPS[group]
  if (!g) throw new MedusaError(MedusaError.Types.INVALID_DATA, `group_by must be one of ${REPORT_GROUPS.join(", ")}.`)
  const { rows } = await db.raw(
    `select ${g.key} as key, min(${g.label}) as label,
            count(*) filter (where r.status in ('sold', 'refunded'))::int as tickets_sold,
            count(*) filter (where r.status = 'refunded')::int as tickets_refunded,
            count(c.id) filter (where c.status = 'admitted')::int as tickets_admitted,
            coalesce(sum(r.people) filter (where r.status = 'sold'), 0)::int as people,
            coalesce(sum(r.unit_amount_minor) filter (where r.status in ('sold', 'refunded')), 0)::int as gross_minor,
            coalesce(sum(r.unit_amount_minor) filter (where r.status = 'refunded'), 0)::int as refunded_minor,
            min(p.commission_bps) as commission_bps
       from ticketing_reservation r
       join ticketing_hold h on h.id = r.hold_id and h.status = 'confirmed'
       join ticketing_session s on s.id = r.session_id
       join ticketing_event e on e.id = s.event_id
       join ticketing_venue v on v.id = e.venue_id
       left join ticketing_credential c on c.reservation_id = r.id
       left join ticketing_promoter p on p.id = h.promoter_id
      where r.business_id = ? and r.deleted_at is null and h.created_at >= ? and h.created_at < ?
      group by ${g.key}
      order by gross_minor desc, key`,
    [businessId, range.from ?? new Date(0), range.to ?? new Date("9999-01-01T00:00:00Z")],
  )
  return rows.map((row) => ({
    key: nullableText(row, "key"),
    label: nullableText(row, "label"),
    ticketsSold: int(row, "tickets_sold"),
    ticketsRefunded: int(row, "tickets_refunded"),
    ticketsAdmitted: int(row, "tickets_admitted"),
    people: int(row, "people"),
    grossMinor: int(row, "gross_minor"),
    refundedMinor: int(row, "refunded_minor"),
    ...(group === "promoter"
      ? {
          commissionMinor:
            row.commission_bps === null || row.commission_bps === undefined
              ? 0
              : Math.floor(((int(row, "gross_minor") - int(row, "refunded_minor")) * Number(row.commission_bps)) / 10_000),
        }
      : {}),
  }))
}
