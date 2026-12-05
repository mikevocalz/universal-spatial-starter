import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

const DAY_MS = 86_400_000
const PAGE_SIZE = 25
const invalid = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message)

function midnight(value: unknown): Date {
  if (typeof value !== "string" || !/^[2-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(value)) {
    throw invalid("start and end are UTC dates in YYYY-MM-DD format.")
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== value) {
    throw invalid("start and end must be real UTC calendar dates.")
  }
  return date
}

export function statementPeriod(query: Record<string, unknown>) {
  if (Object.keys(query).some((key) => key !== "start" && key !== "end" && key !== "offset")) {
    throw invalid("Only start, end and offset are accepted.")
  }
  const start = midnight(query.start)
  const end = midnight(query.end)
  const days = (end.valueOf() - start.valueOf()) / DAY_MS
  if (days < 1 || days > 93) throw invalid("The date window must be between 1 and 93 days; end is exclusive.")
  const offset = query.offset ?? "0"
  if (typeof offset !== "string" || !/^(0|[1-9][0-9]{0,5})$/.test(offset) || Number(offset) % PAGE_SIZE !== 0) {
    throw invalid("offset must be a whole multiple of 25 from 0 to 999975.")
  }
  return { start: start.toISOString(), end: end.toISOString(), offset: Number(offset) }
}

type Summary = {
  currency_code: string
  accrual_count: number
  reversal_count: number
  gross_amount: string
  commission_amount: string
  ledger_net: string
}
type StatementRow = {
  id: string
  order_id: string
  kind: "accrual" | "reversal"
  currency_code: string
  gross_amount: string
  commission_amount: string
  ledger_net: string
  posted_at: string
}
type Statement = { vendor: { id: string; name: string }; count: number; totals: Summary[]; entries: StatementRow[] }

type StatementDb = { raw(sql: string, bindings: unknown[]): Promise<{ rows: Statement[] }> }

/**
 * Use one PG snapshot to bind a staff-invited vendor identity to its active
 * organization and compute exact, currency-separated sums and the page.
 * Parameters are bound. A caller never supplies a vendor identifier.
 */
export async function vendorStatement(
  container: MedusaContainer,
  identity: { actorId: string; authIdentityId: string },
  period: ReturnType<typeof statementPeriod>,
) {
  const db = container.resolve<StatementDb>(ContainerRegistrationKeys.PG_CONNECTION)
  const { rows: [statement] } = await db.raw(
    `with allowed as (
      select v.id, v.name
      from vendor_admin a join vendor v on v.id = a.vendor_id
      where a.id = ? and a.auth_identity_id = ? and a.deleted_at is null
        and v.status = 'active' and v.deleted_at is null
    ), scoped as (
      select e.id, e.order_id, e.kind, lower(e.currency_code) as currency_code,
        e.gross_amount, e.commission_amount, e.created_at
      from commission_entry e join allowed a on a.id = e.vendor_id
      where e.deleted_at is null and e.created_at >= ?::timestamptz and e.created_at < ?::timestamptz
    ), totals as (
      select currency_code,
        count(*) filter (where kind = 'accrual')::int as accrual_count,
        count(*) filter (where kind = 'reversal')::int as reversal_count,
        round(sum(gross_amount), 2)::text as gross_amount,
        round(sum(commission_amount), 2)::text as commission_amount,
        round(sum(gross_amount - commission_amount), 2)::text as ledger_net
      from scoped group by currency_code
    ), page as (
      select id, order_id, kind, currency_code,
        round(gross_amount, 2)::text as gross_amount,
        round(commission_amount, 2)::text as commission_amount,
        round(gross_amount - commission_amount, 2)::text as ledger_net,
        created_at as posted_at
      from scoped order by created_at desc, id desc limit ? offset ?
    )
    select jsonb_build_object('id', a.id, 'name', a.name) as vendor,
      (select count(*)::int from scoped) as count,
      coalesce((select jsonb_agg(t order by t.currency_code) from totals t), '[]'::jsonb) as totals,
      coalesce((select jsonb_agg(p order by p.posted_at desc, p.id desc) from page p), '[]'::jsonb) as entries
    from allowed a`,
    [identity.actorId, identity.authIdentityId, period.start, period.end, PAGE_SIZE, period.offset],
  )
  if (!statement) throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in as an active invited vendor.")
  return { ...statement, ...period, limit: PAGE_SIZE, basis: "commission_ledger" as const }
}
