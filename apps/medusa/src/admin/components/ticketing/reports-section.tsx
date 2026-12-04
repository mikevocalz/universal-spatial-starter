// Reports: confirmed sales between two dates, grouped by event, venue, staff,
// location, channel or promoter, with a totals list under the table. The
// rows are the server's; the totals add up those rows and nothing else.
import { Text, View } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useStore } from "@acme/ui/use-instance-store"

import type { TicketingReportGroup, TicketingReportResponse } from "../../../../../../packages/commerce/ticketing/contract"
import { dataOf, isLoading } from "./ticketing-api"
import { CHANNEL, money, options, PAGE, REPORT_GROUP, REPORTS } from "./ticketing-copy"
import type { StoreApi, TicketingController, TicketingPageState } from "./ticketing-store"
import { DateField, FailureBlock } from "./ticketing-ui"
import { ActionButton, InlineMessage, Panel, SelectField, StateBlock } from "../pos/pos-ui"

interface Props {
  page: StoreApi<TicketingPageState>
  controller: TicketingController
}

type Row = TicketingReportResponse["rows"][number]

const GROUPS = new Set<string>(Object.keys(REPORT_GROUP))
const isGroup = (value: string): value is TicketingReportGroup => GROUPS.has(value)

function groupLabel(group: TicketingReportGroup, row: Row): string {
  if (group === "channel" && (row.key === "online" || row.key === "box_office")) return CHANNEL[row.key]
  return row.label ?? row.key ?? REPORTS.unnamed
}

export function ReportsSection({ page, controller }: Props) {
  const report = useStore(page, (s) => s.report)
  const group = useStore(page, (s) => s.reportGroup)
  const from = useStore(page, (s) => s.reportFrom)
  const to = useStore(page, (s) => s.reportTo)
  const currency = dataOf(useStore(page, (s) => s.currency))
  const data = dataOf(report)
  const shownGroup = data?.group_by ?? group
  const rangeInvalid = Boolean(from && to && from > to)
  const rows = data?.rows ?? []
  const showCommission = shownGroup === "promoter"
  const cash = (amount: number) => (currency ? money(amount, currency) : String(amount))

  const columns: ColumnDef<Row>[] = [
    { id: "group", header: REPORTS.group, accessorFn: (row) => groupLabel(shownGroup, row) },
    { id: "sold", header: REPORTS.sold, accessorFn: (row) => row.tickets_sold, cell: ({ row }) => <Text className="tabular-nums">{row.original.tickets_sold}</Text> },
    { id: "refunded", header: REPORTS.refunded, accessorFn: (row) => row.tickets_refunded, cell: ({ row }) => <Text className="tabular-nums">{row.original.tickets_refunded}</Text> },
    { id: "admitted", header: REPORTS.admitted, accessorFn: (row) => row.tickets_admitted, cell: ({ row }) => <Text className="tabular-nums">{row.original.tickets_admitted}</Text> },
    { id: "people", header: REPORTS.people, accessorFn: (row) => row.people, cell: ({ row }) => <Text className="tabular-nums">{row.original.people}</Text> },
    { id: "gross", header: REPORTS.gross, accessorFn: (row) => row.gross_minor, cell: ({ row }) => <Text className="tabular-nums">{cash(row.original.gross_minor)}</Text> },
    { id: "refundedAmount", header: REPORTS.refundedAmount, accessorFn: (row) => row.refunded_minor, cell: ({ row }) => <Text className="tabular-nums">{cash(row.original.refunded_minor)}</Text> },
    { id: "net", header: REPORTS.net, accessorFn: (row) => row.gross_minor - row.refunded_minor, cell: ({ row }) => <Text className="tabular-nums">{cash(row.original.gross_minor - row.original.refunded_minor)}</Text> },
    ...(showCommission
      ? [{ id: "commission", header: REPORTS.commission, accessorFn: (row: Row) => row.commission_minor ?? 0, cell: ({ row }: { row: { original: Row } }) => <Text className="tabular-nums">{row.original.commission_minor === undefined ? PAGE.none : cash(row.original.commission_minor)}</Text> }]
      : []),
  ]

  const sum = (pick: (row: Row) => number) => rows.reduce((total, row) => total + pick(row), 0)
  const totals: { label: string; value: string }[] = [
    { label: REPORTS.sold, value: String(sum((r) => r.tickets_sold)) },
    { label: REPORTS.refunded, value: String(sum((r) => r.tickets_refunded)) },
    { label: REPORTS.admitted, value: String(sum((r) => r.tickets_admitted)) },
    { label: REPORTS.people, value: String(sum((r) => r.people)) },
    { label: REPORTS.gross, value: cash(sum((r) => r.gross_minor)) },
    { label: REPORTS.refundedAmount, value: cash(sum((r) => r.refunded_minor)) },
    { label: REPORTS.net, value: cash(sum((r) => r.gross_minor - r.refunded_minor)) },
    ...(showCommission ? [{ label: REPORTS.commission, value: cash(sum((r) => r.commission_minor ?? 0)) }] : []),
  ]

  // An older server refuses group_by=promoter as invalid input.
  const unsupportedGroup = report.status === "failed" && report.error.code === "invalid_input" && group === "promoter"

  return (
    <Panel id="tix-reports" heading={REPORTS.heading} description={REPORTS.description} busy={report.status === "loading"}>
      <View className="flex flex-wrap items-end gap-3">
        <View className="w-48">
          <SelectField id="tix-report-group" label={REPORTS.groupBy} value={group} onChange={(value) => { if (isGroup(value)) controller.patch({ reportGroup: value }) }} options={options(REPORT_GROUP)} />
        </View>
        <View className="w-44">
          <DateField id="tix-report-from" label={REPORTS.from} value={from} max={to || undefined} onChange={(day) => controller.patch({ reportFrom: day })} />
        </View>
        <View className="w-44">
          <DateField id="tix-report-to" label={REPORTS.to} value={to} min={from || undefined} onChange={(day) => controller.patch({ reportTo: day })} />
        </View>
        <ActionButton label={REPORTS.run} variant="primary" disabled={rangeInvalid} busy={report.status === "loading"} busyLabel={PAGE.loading} onPress={() => void controller.loadReport()} />
      </View>
      {rangeInvalid ? <InlineMessage tone="error">{REPORTS.rangeInvalid}</InlineMessage> : null}
      {currency ? <Text className="txt-compact-xsmall text-ui-fg-subtle">{REPORTS.currencyNote(currency)}</Text> : null}
      {unsupportedGroup ? (
        <StateBlock title={REPORTS.groupUnsupported(REPORT_GROUP[group])} />
      ) : report.status === "failed" ? (
        <FailureBlock error={report.error} what={REPORTS.unavailable} route="GET /admin/ticketing/reports" onRetry={() => void controller.loadReport()} />
      ) : null}
      {report.status === "failed" && !data ? null : (
        <DataTable
          data={rows}
          columns={columns}
          caption={REPORTS.caption(REPORT_GROUP[shownGroup])}
          getRowId={(row) => row.key ?? "none"}
          loading={!data && isLoading(report)}
          emptyState={<StateBlock title={REPORTS.emptyTitle} body={REPORTS.emptyBody} />}
        />
      )}
      {rows.length > 0 ? (
        <View role="group" aria-label={REPORTS.totalsName} className="flex flex-col gap-1 border-t border-ui-border-strong pt-3">
          <Text className="txt-compact-small-plus text-ui-fg-base">{REPORTS.totals}</Text>
          <View className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
            {totals.map((total) => (
              <View key={total.label} className="flex items-baseline justify-between gap-4 txt-compact-small">
                <Text className="text-ui-fg-subtle">{total.label}</Text>
                <Text className="txt-compact-small-plus tabular-nums text-ui-fg-base">{total.value}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Panel>
  )
}
