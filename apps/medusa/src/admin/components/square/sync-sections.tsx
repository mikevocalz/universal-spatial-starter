// The ten sections of the Square sync screen. Each one subscribes to the
// slice of the page store it shows and calls the controller for loads and
// actions; none holds React state.
import type { ReactNode } from "react"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useAppForm } from "@acme/ui/admin/form"
import { List, ListItem, Paragraph, Text, View } from "@acme/ui/html/host"
import { useStore } from "@acme/ui/use-instance-store"

import type {
  ReconciledOrder,
  SquareSyncAuditRow,
  SquareSyncConflictRow,
  SquareSyncCustomerRow,
  SquareSyncInboxRow,
  SquareSyncOrderRow,
  SquareSyncOutboxRow,
  SquareSyncSettings,
  SquareSyncVariationRow,
  SyncLocation,
  SyncOverview,
} from "./sync-api"
import { SYNC_BASE } from "./sync-api"
import {
  AUDIT,
  BALANCE,
  CATALOG,
  CONFLICT_KIND,
  CONFLICTS,
  CUSTOMERS,
  DIRECTION,
  EMPTY,
  EVENT_STATUS,
  FAILED,
  humanize,
  INVENTORY,
  label,
  LOADING,
  MAPPING_SOURCE,
  ORDERS,
  OUTBOX_STATUS,
  OVERVIEW,
  RECONCILIATION,
  SETTINGS,
} from "./sync-copy"
import { dataOf, type ListKey, type SyncController, type SyncStore } from "./sync-store"
import { ActionButton, FailureBlock, Panel, RemoteTable, StateBlock, Tag, type Tone } from "./sync-ui"

type Store = SyncStore
interface SectionProps {
  store: Store
  controller: SyncController
}

// ---------------------------------------------------------------- formatting

export function money(minor: number | null, currency: string | null, unknown: string = RECONCILIATION.unknown) {
  if (minor === null || !currency) return unknown
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100)
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`
  }
}

export function when(iso: string | null) {
  if (!iso) return ""
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
}

const Mono = ({ children }: { children: string }) => <Text className="txt-compact-small break-all font-mono text-ui-fg-base">{children}</Text>
const Muted = ({ children }: { children: string }) => <Text className="txt-compact-small text-ui-fg-muted">{children}</Text>

/** Counts for one binding from the overview's per-binding status rows. */
export function countsFor(overview: SyncOverview, bindingId: string) {
  const sum = (rows: SyncOverview["inbox"], ...statuses: string[]) =>
    rows.filter((r) => r.binding_id === bindingId && statuses.includes(r.status)).reduce((n, r) => n + r.n, 0)
  return {
    waiting: sum(overview.inbox, "pending"),
    applied: sum(overview.inbox, "processed"),
    held: sum(overview.inbox, "conflict"),
    failedEvents: sum(overview.inbox, "failed"),
    toSend: sum(overview.outbox, "pending", "sending"),
    failedUpdates: sum(overview.outbox, "failed"),
    sent: sum(overview.outbox, "sent"),
    conflicts: overview.conflicts.filter((c) => c.binding_id === bindingId).length,
  }
}

function useList<K extends ListKey>(store: Store, key: K) {
  return useStore(store, (s) => s.lists[key])
}

function usePending(store: Store, key: string) {
  return useStore(store, (s) => Boolean(s.pending[key]))
}

const useOnline = (store: Store) => useStore(store, (s) => s.online)

// ---------------------------------------------------------------- overview

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <ListItem className="flex flex-col gap-0.5">
      <Text className="txt-compact-small text-ui-fg-subtle">{term}</Text>
      <Text className="txt-compact-medium-plus tabular-nums text-ui-fg-base">{children}</Text>
    </ListItem>
  )
}

export function OverviewSection({ store }: SectionProps) {
  const overview = useStore(store, (s) => dataOf(s.overview))
  const bindingId = useStore(store, (s) => s.bindingId)
  const attention = useStore(store, (s) => dataOf(s.reconciliation)?.needs_attention ?? null)
  const binding = overview?.bindings.find((b) => b.id === bindingId)
  if (!overview || !binding) return null
  const counts = countsFor(overview, binding.id)
  const latest = overview.recent_events.find((e) => e.binding_id === binding.id)
  const caps = overview.capabilities
  return (
    <View className="flex flex-col gap-3">
      <Panel id="square-sync-connection" heading={OVERVIEW.connection}>
        <View className="flex flex-wrap gap-2">
          <Tag tone={binding.state === "active" ? "green" : "neutral"}>{binding.state === "active" ? "Connected" : "Disconnected"}</Tag>
          <Tag tone={caps.webhook ? "green" : "orange"}>{caps.webhook ? OVERVIEW.webhookOn : OVERVIEW.webhookOff}</Tag>
          <Tag tone={caps.square_api ? "green" : "orange"}>{caps.square_api ? OVERVIEW.apiOn : OVERVIEW.apiOff}</Tag>
          {binding.catalog_stale_at ? <Tag tone="orange">{OVERVIEW.catalogStale}</Tag> : null}
        </View>
        <List className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Fact term={OVERVIEW.environment}>{humanize(binding.environment)}</Fact>
          <Fact term={OVERVIEW.connectedSince}>{when(binding.connected_at)}</Fact>
          <Fact term={OVERVIEW.latest}>{latest ? `${latest.event_type}, ${when(latest.occurred_at)}` : OVERVIEW.noEvents}</Fact>
        </List>
      </Panel>
      <Panel id="square-sync-counts" heading={OVERVIEW.counts}>
        <List className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Fact term={OVERVIEW.waiting}>{counts.waiting}</Fact>
          <Fact term={OVERVIEW.applied}>{counts.applied}</Fact>
          <Fact term={OVERVIEW.held}>{counts.held}</Fact>
          <Fact term={OVERVIEW.failedEvents}>{counts.failedEvents}</Fact>
          <Fact term={OVERVIEW.toSend}>{counts.toSend}</Fact>
          <Fact term={OVERVIEW.failedUpdates}>{counts.failedUpdates}</Fact>
          <Fact term={OVERVIEW.sent}>{counts.sent}</Fact>
          <Fact term={OVERVIEW.ordersAttention}>{attention ?? "–"}</Fact>
        </List>
      </Panel>
    </View>
  )
}

// ---------------------------------------------------------------- catalog

const variationColumns: ColumnDef<SquareSyncVariationRow>[] = [
  { accessorKey: "sku", header: CATALOG.sku, cell: ({ row }) => (row.original.sku ? <Mono>{row.original.sku}</Mono> : <Muted>{CATALOG.noSku}</Muted>) },
  { accessorKey: "square_variation_id", header: CATALOG.variation, cell: ({ row }) => <Mono>{row.original.square_variation_id}</Mono> },
  { accessorKey: "square_item_id", header: CATALOG.item, cell: ({ row }) => <Mono>{row.original.square_item_id}</Mono> },
  { accessorKey: "variant_id", header: CATALOG.variant, cell: ({ row }) => <Mono>{row.original.variant_id}</Mono> },
  { accessorKey: "source", header: CATALOG.source, cell: ({ row }) => label(MAPPING_SOURCE, row.original.source) },
  { accessorKey: "updated_at", header: CATALOG.updated, cell: ({ row }) => when(row.original.updated_at) },
]

export function CatalogSection({ store, controller }: SectionProps) {
  const list = useList(store, "variations")
  const stale = useStore(store, (s) => {
    const o = dataOf(s.overview)
    return Boolean(o?.bindings.find((b) => b.id === s.bindingId)?.catalog_stale_at)
  })
  return (
    <Panel id="square-sync-catalog" heading="Catalog" description={stale ? CATALOG.stale : undefined}>
      <RemoteTable
        remote={list.remote}
        offset={list.offset}
        columns={variationColumns}
        caption={CATALOG.caption}
        empty={EMPTY.catalog}
        getRowId={(r) => r.id}
        onPage={(offset) => void controller.loadList("variations", offset)}
        onRetry={() => void controller.loadList("variations")}
        unsupported={{ what: "Linked variations", route: `${SYNC_BASE}/variations` }}
      />
    </Panel>
  )
}

// ---------------------------------------------------------------- inventory

const locationColumns: ColumnDef<SyncLocation>[] = [
  { accessorKey: "square_location_id", header: INVENTORY.square, cell: ({ row }) => <Mono>{row.original.square_location_id}</Mono> },
  { accessorKey: "stock_location_id", header: INVENTORY.stock, cell: ({ row }) => <Mono>{row.original.stock_location_id}</Mono> },
  {
    accessorKey: "inventory_direction",
    header: INVENTORY.owner,
    cell: ({ row }) => {
      const d = row.original.inventory_direction
      const tone: Tone = d === "none" ? "neutral" : "blue"
      return <Tag tone={tone}>{DIRECTION[d] ?? humanize(d)}</Tag>
    },
  },
]

export function InventorySection({ store, controller }: SectionProps) {
  const overview = useStore(store, (s) => s.overview)
  const bindingId = useStore(store, (s) => s.bindingId)
  const data = dataOf(overview)
  const rows = data ? data.locations.filter((l) => l.binding_id === bindingId) : []
  return (
    <Panel id="square-sync-inventory" heading="Inventory" description={INVENTORY.note}>
      <FailureBlock remote={overview} onRetry={() => void controller.refresh()} />
      <DataTable
        data={rows}
        columns={locationColumns}
        caption={INVENTORY.caption}
        getRowId={(r) => r.square_location_id}
        loading={!data}
        loadingRows={2}
        emptyState={<StateBlock title={EMPTY.inventory.title} body={EMPTY.inventory.body} />}
        mode={{ kind: "client" }}
      />
    </Panel>
  )
}

// ---------------------------------------------------------------- orders

const orderColumns: ColumnDef<SquareSyncOrderRow>[] = [
  { accessorKey: "square_order_id", header: ORDERS.order, cell: ({ row }) => <Mono>{row.original.square_order_id}</Mono> },
  { accessorKey: "state", header: ORDERS.state, cell: ({ row }) => humanize(row.original.state.toLowerCase()) },
  { accessorKey: "total_minor", header: ORDERS.total, cell: ({ row }) => money(row.original.total_minor, row.original.currency) },
  { accessorKey: "tax_minor", header: ORDERS.tax, cell: ({ row }) => money(row.original.tax_minor, row.original.currency, "–") },
  { accessorKey: "discount_minor", header: ORDERS.discount, cell: ({ row }) => money(row.original.discount_minor, row.original.currency, "–") },
  {
    accessorKey: "medusa_order_id",
    header: ORDERS.medusa,
    cell: ({ row }) => (row.original.medusa_order_id ? <Mono>{row.original.medusa_order_id}</Mono> : <Muted>{ORDERS.notCreated}</Muted>),
  },
  { accessorKey: "updated_at", header: ORDERS.updated, cell: ({ row }) => when(row.original.updated_at) },
]

export function OrdersSection({ store, controller }: SectionProps) {
  const list = useList(store, "orders")
  return (
    <Panel id="square-sync-orders" heading="Orders">
      <RemoteTable
        remote={list.remote}
        offset={list.offset}
        columns={orderColumns}
        caption={ORDERS.caption}
        empty={EMPTY.orders}
        getRowId={(r) => r.id}
        onPage={(offset) => void controller.loadList("orders", offset)}
        onRetry={() => void controller.loadList("orders")}
        unsupported={{ what: "Imported orders", route: `${SYNC_BASE}/orders` }}
      />
    </Panel>
  )
}

// ---------------------------------------------------------------- customers

const customerColumns: ColumnDef<SquareSyncCustomerRow>[] = [
  { accessorKey: "square_customer_id", header: CUSTOMERS.square, cell: ({ row }) => <Mono>{row.original.square_customer_id}</Mono> },
  {
    accessorKey: "customer_id",
    header: CUSTOMERS.medusa,
    cell: ({ row }) => (row.original.customer_id ? <Mono>{row.original.customer_id}</Mono> : <Muted>{CUSTOMERS.unlinked}</Muted>),
  },
  {
    accessorKey: "square_deleted",
    header: CUSTOMERS.status,
    cell: ({ row }) => (row.original.square_deleted ? <Tag tone="orange">{CUSTOMERS.deleted}</Tag> : <Tag tone="neutral">{CUSTOMERS.active}</Tag>),
  },
  { accessorKey: "updated_at", header: CUSTOMERS.updated, cell: ({ row }) => when(row.original.updated_at) },
]

export function CustomersSection({ store, controller }: SectionProps) {
  const list = useList(store, "customers")
  return (
    <Panel id="square-sync-customers" heading="Customers" description={CUSTOMERS.privacy}>
      <RemoteTable
        remote={list.remote}
        offset={list.offset}
        columns={customerColumns}
        caption={CUSTOMERS.caption}
        empty={EMPTY.customers}
        getRowId={(r) => r.id}
        onPage={(offset) => void controller.loadList("customers", offset)}
        onRetry={() => void controller.loadList("customers")}
        unsupported={{ what: "Linked customers", route: `${SYNC_BASE}/customers` }}
      />
    </Panel>
  )
}

// ---------------------------------------------------------------- failed jobs

function ReplayButton({ store, controller, row }: SectionProps & { row: SquareSyncInboxRow }) {
  const busy = usePending(store, `replay:${row.id}`)
  const online = useOnline(store)
  return (
    <ActionButton
      label={FAILED.replay}
      busyLabel={FAILED.replaying}
      busy={busy}
      disabled={!online}
      onPress={() => void controller.replay(row.id)}
      accessibleName={`${FAILED.replay} ${row.event_type}, ${when(row.occurred_at)}`}
    />
  )
}

function RetryButton({ store, controller, row }: SectionProps & { row: SquareSyncOutboxRow }) {
  const busy = usePending(store, `retry:${row.id}`)
  const online = useOnline(store)
  return (
    <ActionButton
      label={FAILED.retry}
      busyLabel={FAILED.retrying}
      busy={busy}
      disabled={!online}
      onPress={() => void controller.retry(row.id)}
      accessibleName={`${FAILED.retry} ${humanize(row.kind)}, ${when(row.updated_at)}`}
    />
  )
}

/** Failed events among the overview's 50 most recent, shaped as list rows, for servers without the inbox list. */
function recentFailures(overview: SyncOverview | null, bindingId: string | null): SquareSyncInboxRow[] {
  if (!overview) return []
  return overview.recent_events.flatMap((e) =>
    e.binding_id === bindingId && e.status === "failed"
      ? [{ id: e.id, binding_id: e.binding_id, event_id: e.id, event_type: e.event_type, occurred_at: e.occurred_at, status: "failed" as const, status_reason: e.status_reason, attempts: e.attempts, duplicate_count: e.duplicate_count, updated_at: e.occurred_at }]
      : []
  )
}

/** Open conflicts from the overview (up to 50), shaped as list rows, for servers without the conflicts list. */
function overviewConflicts(overview: SyncOverview | null, bindingId: string | null): SquareSyncConflictRow[] {
  if (!overview) return []
  return overview.conflicts.flatMap((c) => (c.binding_id === bindingId ? [{ ...c, detail: {}, status: "open" as const }] : []))
}

export function FailedSection(props: SectionProps) {
  const { store, controller } = props
  const overview = useStore(store, (s) => dataOf(s.overview))
  const bindingId = useStore(store, (s) => s.bindingId)
  const inbox = useList(store, "failedInbox")
  const outbox = useList(store, "failedOutbox")
  const inboxColumns: ColumnDef<SquareSyncInboxRow>[] = [
    { accessorKey: "event_type", header: FAILED.event, cell: ({ row }) => <Mono>{row.original.event_type}</Mono> },
    { accessorKey: "occurred_at", header: FAILED.received, cell: ({ row }) => when(row.original.occurred_at) },
    { accessorKey: "status_reason", header: FAILED.reason, cell: ({ row }) => (row.original.status_reason ? humanize(row.original.status_reason) : label(EVENT_STATUS, row.original.status)) },
    { accessorKey: "attempts", header: FAILED.attempts },
    { id: "replay", header: FAILED.action, enableSorting: false, cell: ({ row }) => <ReplayButton {...props} row={row.original} /> },
  ]
  const outboxColumns: ColumnDef<SquareSyncOutboxRow>[] = [
    { accessorKey: "kind", header: FAILED.kind, cell: ({ row }) => humanize(row.original.kind) },
    { accessorKey: "last_error", header: FAILED.error, cell: ({ row }) => (row.original.last_error ? row.original.last_error : label(OUTBOX_STATUS, row.original.status)) },
    { accessorKey: "attempts", header: FAILED.attempts },
    { accessorKey: "next_attempt_at", header: FAILED.nextTry, cell: ({ row }) => (row.original.next_attempt_at ? when(row.original.next_attempt_at) : <Muted>{FAILED.noNextTry}</Muted>) },
    { id: "retry", header: FAILED.action, enableSorting: false, cell: ({ row }) => <RetryButton {...props} row={row.original} /> },
  ]
  return (
    <View className="flex flex-col gap-3">
      <Panel id="square-sync-failed-inbox" heading={FAILED.inboxHeading} description={FAILED.intro}>
        <RemoteTable
          remote={inbox.remote}
          offset={inbox.offset}
          columns={inboxColumns}
          caption={FAILED.inboxCaption}
          empty={EMPTY.failedInbox}
          getRowId={(r) => r.id}
          onPage={(offset) => void controller.loadList("failedInbox", offset)}
          onRetry={() => void controller.loadList("failedInbox")}
          unsupported={{ what: "Failed events", route: `${SYNC_BASE}/inbox?status=failed` }}
          fallback={{ rows: recentFailures(overview, bindingId), note: FAILED.recentOnly }}
        />
      </Panel>
      <Panel id="square-sync-failed-outbox" heading={FAILED.outboxHeading}>
        <RemoteTable
          remote={outbox.remote}
          offset={outbox.offset}
          columns={outboxColumns}
          caption={FAILED.outboxCaption}
          empty={EMPTY.failedOutbox}
          getRowId={(r) => r.id}
          onPage={(offset) => void controller.loadList("failedOutbox", offset)}
          onRetry={() => void controller.loadList("failedOutbox")}
          unsupported={{ what: "Failed updates", route: `${SYNC_BASE}/outbox?status=failed` }}
        />
      </Panel>
    </View>
  )
}

// ---------------------------------------------------------------- conflicts

function ResolveButton({ store, controller, row }: SectionProps & { row: SquareSyncConflictRow }) {
  const busy = usePending(store, `resolve:${row.id}`)
  const online = useOnline(store)
  return (
    <ActionButton
      label={CONFLICTS.resolve}
      busyLabel={CONFLICTS.resolving}
      busy={busy}
      disabled={!online}
      onPress={() => void controller.resolve(row.id)}
      accessibleName={`${CONFLICTS.resolve}: ${label(CONFLICT_KIND, row.kind)}, ${row.subject}`}
    />
  )
}

export function ConflictsSection(props: SectionProps) {
  const { store, controller } = props
  const overview = useStore(store, (s) => dataOf(s.overview))
  const bindingId = useStore(store, (s) => s.bindingId)
  const list = useList(store, "conflicts")
  const columns: ColumnDef<SquareSyncConflictRow>[] = [
    { accessorKey: "kind", header: CONFLICTS.kind, cell: ({ row }) => label(CONFLICT_KIND, row.original.kind) },
    { accessorKey: "subject", header: CONFLICTS.subject, cell: ({ row }) => <Mono>{row.original.subject}</Mono> },
    { accessorKey: "occurrences", header: CONFLICTS.occurrences, cell: ({ row }) => CONFLICTS.times(row.original.occurrences) },
    { accessorKey: "updated_at", header: CONFLICTS.updated, cell: ({ row }) => when(row.original.updated_at) },
    { id: "resolve", header: FAILED.action, enableSorting: false, cell: ({ row }) => <ResolveButton {...props} row={row.original} /> },
  ]
  return (
    <Panel id="square-sync-conflicts" heading="Conflicts" description={CONFLICTS.intro}>
      <RemoteTable
        remote={list.remote}
        offset={list.offset}
        columns={columns}
        caption={CONFLICTS.caption}
        empty={EMPTY.conflicts}
        getRowId={(r) => r.id}
        onPage={(offset) => void controller.loadList("conflicts", offset)}
        onRetry={() => void controller.loadList("conflicts")}
        unsupported={{ what: "Conflicts", route: `${SYNC_BASE}/conflicts` }}
        fallback={{ rows: overviewConflicts(overview, bindingId), note: CONFLICTS.recentOnly }}
      />
    </Panel>
  )
}

// ---------------------------------------------------------------- reconciliation

const BALANCE_TONE: Record<ReconciledOrder["balance"], Tone> = {
  balanced: "green",
  refunded: "neutral",
  partially_refunded: "neutral",
  unpaid: "orange",
  total_unknown: "orange",
  partially_paid: "red",
  overpaid: "red",
  over_refunded: "red",
}

const reconciledColumns: ColumnDef<ReconciledOrder>[] = [
  { accessorKey: "square_order_id", header: RECONCILIATION.order, cell: ({ row }) => <Mono>{row.original.square_order_id}</Mono> },
  { accessorKey: "total_minor", header: RECONCILIATION.total, cell: ({ row }) => money(row.original.total_minor, row.original.currency) },
  { accessorKey: "paid_minor", header: RECONCILIATION.paid, cell: ({ row }) => money(row.original.paid_minor, row.original.currency) },
  { accessorKey: "refunded_minor", header: RECONCILIATION.refunded, cell: ({ row }) => money(row.original.refunded_minor, row.original.currency) },
  { accessorKey: "payment_count", header: RECONCILIATION.payments },
  { accessorKey: "balance", header: RECONCILIATION.balance, cell: ({ row }) => <Tag tone={BALANCE_TONE[row.original.balance] ?? "neutral"}>{label(BALANCE, row.original.balance)}</Tag> },
]

const NEEDS_ATTENTION: ReadonlySet<string> = new Set(["over_refunded", "overpaid", "partially_paid"])

export function ReconciliationSection({ store, controller }: SectionProps) {
  const remote = useStore(store, (s) => s.reconciliation)
  const bindingId = useStore(store, (s) => s.bindingId)
  const data = dataOf(remote)
  const retry = () => void controller.loadSection("reconciliation")
  if (remote.status === "failed" && !data) {
    return (
      <Panel id="square-sync-reconciliation" heading="Reconciliation">
        <FailureBlock remote={remote} onRetry={retry} unsupported={{ what: "Reconciliation", route: `${SYNC_BASE}/bindings/${bindingId ?? ":id"}/reconciliation` }} />
      </Panel>
    )
  }
  const attention = data ? data.orders.filter((o) => NEEDS_ATTENTION.has(o.balance)) : []
  return (
    <View className="flex flex-col gap-3">
      <Panel id="square-sync-reconciliation" heading="Reconciliation" description={RECONCILIATION.limit}>
        {remote.status === "failed" ? <FailureBlock remote={remote} onRetry={retry} /> : null}
        {data ? (
          <List className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ListItem className="flex flex-col gap-0.5">
              <Text className="txt-compact-small text-ui-fg-subtle">{RECONCILIATION.attentionHeading}</Text>
              <Text className="txt-compact-medium-plus tabular-nums text-ui-fg-base">{RECONCILIATION.attention(data.needs_attention)}</Text>
            </ListItem>
            <ListItem className="flex flex-col gap-0.5">
              <Text className="txt-compact-small text-ui-fg-subtle">{RECONCILIATION.summary}</Text>
              <Text className="txt-compact-medium-plus tabular-nums text-ui-fg-base">{RECONCILIATION.orphans(data.payments_without_order)}</Text>
            </ListItem>
          </List>
        ) : null}
      </Panel>
      <Panel id="square-sync-reconciliation-attention" heading={RECONCILIATION.attentionHeading}>
        <DataTable
          data={attention}
          columns={reconciledColumns}
          caption={RECONCILIATION.attentionCaption}
          getRowId={(r) => r.square_order_id}
          loading={!data}
          loadingRows={2}
          emptyState={<Paragraph className="txt-small text-ui-fg-subtle">{EMPTY.attention}</Paragraph>}
          mode={{ kind: "client" }}
        />
      </Panel>
      <Panel id="square-sync-reconciliation-all" heading={RECONCILIATION.allHeading}>
        <DataTable
          data={data?.orders ?? []}
          columns={reconciledColumns}
          caption={RECONCILIATION.allCaption}
          getRowId={(r) => r.square_order_id}
          loading={!data}
          loadingRows={3}
          emptyState={<StateBlock title={EMPTY.reconciliation.title} body={EMPTY.reconciliation.body} />}
          mode={{ kind: "client", pageSize: 25 }}
        />
      </Panel>
    </View>
  )
}

// ---------------------------------------------------------------- audit

const auditColumns: ColumnDef<SquareSyncAuditRow>[] = [
  { accessorKey: "created_at", header: AUDIT.when, cell: ({ row }) => when(row.original.created_at) },
  { accessorKey: "actor", header: AUDIT.actor, cell: ({ row }) => (row.original.actor === "system" ? AUDIT.system : row.original.actor) },
  { accessorKey: "action", header: AUDIT.action, cell: ({ row }) => humanize(row.original.action) },
  { accessorKey: "subject", header: AUDIT.subject, cell: ({ row }) => (row.original.subject ? <Mono>{row.original.subject}</Mono> : <Muted>–</Muted>) },
]

export function AuditSection({ store, controller }: SectionProps) {
  const list = useList(store, "audit")
  return (
    <Panel id="square-sync-audit" heading="Audit">
      <RemoteTable
        remote={list.remote}
        offset={list.offset}
        columns={auditColumns}
        caption={AUDIT.caption}
        empty={EMPTY.audit}
        getRowId={(r) => r.id}
        onPage={(offset) => void controller.loadList("audit", offset)}
        onRetry={() => void controller.loadList("audit")}
        unsupported={{ what: "The sync audit log", route: `${SYNC_BASE}/audit` }}
      />
    </Panel>
  )
}

// ---------------------------------------------------------------- settings

function SettingsForm({ bindingId, initial, controller, disabled }: { bindingId: string; initial: SquareSyncSettings; controller: SyncController; disabled: boolean }) {
  const form = useAppForm({
    defaultValues: initial,
    onSubmit: async ({ value }) => {
      await controller.saveSettings(bindingId, value, SETTINGS.saved)
    },
  })
  return (
    <View className="flex max-w-xl flex-col gap-4">
      <form.AppField name="catalog_source">{(field) => <field.Select label={SETTINGS.catalog} options={SETTINGS.catalogOptions} disabled={disabled} />}</form.AppField>
      <form.AppField name="customers">{(field) => <field.Select label={SETTINGS.customers} options={SETTINGS.customerOptions} disabled={disabled} />}</form.AppField>
      <form.AppField name="orders">{(field) => <field.Select label={SETTINGS.orders} options={SETTINGS.orderOptions} disabled={disabled} />}</form.AppField>
      <form.AppForm>
        <form.SubmitButton title={SETTINGS.save} />
      </form.AppForm>
    </View>
  )
}

export function SettingsSection({ store, controller }: SectionProps) {
  const remote = useStore(store, (s) => s.settings)
  const bindingId = useStore(store, (s) => s.bindingId)
  const online = useOnline(store)
  const data = dataOf(remote)
  return (
    <Panel id="square-sync-settings" heading={SETTINGS.heading} description={SETTINGS.intro}>
      {remote.status === "failed" ? (
        <FailureBlock
          remote={remote}
          onRetry={() => void controller.loadSection("settings")}
          unsupported={{ what: "Sync settings", route: `${SYNC_BASE}/bindings/${bindingId ?? ":id"}/settings` }}
        />
      ) : null}
      {data && bindingId ? (
        <SettingsForm key={`${bindingId}:${JSON.stringify(data)}`} bindingId={bindingId} initial={data} controller={controller} disabled={!online} />
      ) : remote.status !== "failed" ? (
        <Text role="status" className="txt-compact-small text-ui-fg-muted">
          {LOADING}
        </Text>
      ) : null}
    </Panel>
  )
}
