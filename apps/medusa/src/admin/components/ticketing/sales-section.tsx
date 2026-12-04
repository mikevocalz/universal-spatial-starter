// Sales: confirmed holds from both channels, newest first, filtered by
// session, channel, staff member and promoter.
import { Text, View } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useStore } from "@acme/ui/use-instance-store"

import type { TicketingHold } from "../../../../../../packages/commerce/ticketing/contract"
import { dataOf, isLoading } from "./ticketing-api"
import { CHANNEL, formatDateTime, money, PAGE, SALES, sessionLabel } from "./ticketing-copy"
import { catalogueEvents, SALES_PAGE, type StoreApi, type TicketingController, type TicketingPageState } from "./ticketing-store"
import { FailureBlock, Pager } from "./ticketing-ui"
import { ActionButton, Field, Panel, SelectField, StateBlock, Tag } from "../pos/pos-ui"

interface Props {
  page: StoreApi<TicketingPageState>
  controller: TicketingController
}

export function SalesSection({ page, controller }: Props) {
  const sales = useStore(page, (s) => s.sales)
  const filter = useStore(page, (s) => s.salesFilter)
  const staffDraft = useStore(page, (s) => s.salesStaffDraft)
  const offset = useStore(page, (s) => s.salesOffset)
  const promoters = dataOf(useStore(page, (s) => s.promoters)) ?? []
  const events = useStore(page, catalogueEvents)
  const data = dataOf(sales)
  const filtered = Boolean(filter.session_id || filter.channel || filter.staff_user_id || filter.promoter_id)

  const sessionOptions = events.flatMap((event) => event.sessions.map((session) => ({ value: session.id, label: sessionLabel(event.title, session.starts_at, event.venue.time_zone) })))
  const sessionName = (id: string) => sessionOptions.find((o) => o.value === id)?.label ?? id
  const promoterName = (id: string | null) => (id ? promoters.find((p) => p.id === id)?.name ?? id : PAGE.none)

  const columns: ColumnDef<TicketingHold>[] = [
    { id: "sold", header: SALES.soldAt, accessorFn: (row) => row.created_at, cell: ({ row }) => <Text className="tabular-nums">{formatDateTime(row.original.created_at)}</Text> },
    { id: "channel", header: SALES.channel, accessorFn: (row) => row.channel, cell: ({ row }) => <Tag tone={row.original.channel === "online" ? "blue" : "neutral"}>{CHANNEL[row.original.channel]}</Tag> },
    { id: "session", header: SALES.session, accessorFn: (row) => sessionName(row.session_id) },
    {
      id: "tickets",
      header: SALES.tickets,
      accessorFn: (row) => row.tickets.length,
      cell: ({ row }) => <Text className="tabular-nums">{SALES.ticketsCount(row.original.tickets.length, row.original.tickets.reduce((sum, t) => sum + t.people, 0))}</Text>,
    },
    { id: "total", header: SALES.total, accessorFn: (row) => row.amount_minor, cell: ({ row }) => <Text className="tabular-nums">{money(row.original.amount_minor, row.original.currency_code)}</Text> },
    { id: "promoter", header: SALES.promoter, accessorFn: (row) => promoterName(row.promoter_id) },
    { id: "order", header: SALES.order, enableSorting: false, accessorFn: (row) => row.order_id ?? PAGE.none },
  ]

  return (
    <Panel id="tix-sales" heading={SALES.heading} description={SALES.description} busy={sales.status === "loading"} actions={<ActionButton label={PAGE.reload} onPress={() => void controller.loadSales(offset)} />}>
      <View className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField
          id="tix-sales-session"
          label={SALES.session}
          value={filter.session_id}
          onChange={(value) => controller.setSalesFilter({ session_id: value })}
          options={[{ value: "", label: SALES.allSessions }, ...sessionOptions]}
        />
        <SelectField
          id="tix-sales-channel"
          label={SALES.channel}
          value={filter.channel}
          onChange={(value) => controller.setSalesFilter({ channel: value === "online" || value === "box_office" ? value : "" })}
          options={[{ value: "", label: SALES.allChannels }, { value: "online", label: CHANNEL.online }, { value: "box_office", label: CHANNEL.box_office }]}
        />
        <Field
          id="tix-sales-staff"
          label={SALES.staff}
          hint={SALES.staffHint}
          value={staffDraft}
          onChange={(value) => controller.patch({ salesStaffDraft: value })}
          onEnter={() => controller.setSalesFilter({ staff_user_id: page.getState().salesStaffDraft.trim() })}
        />
        <SelectField
          id="tix-sales-promoter"
          label={SALES.promoter}
          value={filter.promoter_id}
          onChange={(value) => controller.setSalesFilter({ promoter_id: value })}
          options={[{ value: "", label: SALES.allPromoters }, ...promoters.map((p) => ({ value: p.id, label: p.name }))]}
        />
      </View>
      <View className="flex flex-wrap gap-2">
        <ActionButton label={SALES.apply} onPress={() => controller.setSalesFilter({ staff_user_id: page.getState().salesStaffDraft.trim() })} />
        {filtered ? <ActionButton label={SALES.clear} onPress={controller.clearSalesFilter} /> : null}
      </View>
      {sales.status === "failed" ? <FailureBlock error={sales.error} what={SALES.unavailable} route="GET /admin/ticketing/sales" onRetry={() => void controller.loadSales(offset)} /> : null}
      {sales.status === "failed" && !data ? null : (
        <DataTable
          data={data?.sales ?? []}
          columns={columns}
          caption={SALES.caption}
          getRowId={(row) => row.id}
          loading={!data && isLoading(sales)}
          emptyState={filtered ? <StateBlock title={SALES.emptyFilteredTitle} body={SALES.emptyFilteredBody} /> : <StateBlock title={SALES.emptyTitle} body={SALES.emptyBody} />}
        />
      )}
      {data ? <Pager offset={offset} pageSize={SALES_PAGE} count={data.count} busy={sales.status === "loading"} onPage={(next) => void controller.loadSales(next)} /> : null}
    </Panel>
  )
}
