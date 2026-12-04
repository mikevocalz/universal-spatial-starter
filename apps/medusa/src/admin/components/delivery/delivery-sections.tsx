// The three parts of Orders > Local delivery: the queue, the open delivery
// with its timeline and actions, and the driver list. Built on the kit's DOM
// host elements and the POS page's small compositions (components/pos/pos-ui.tsx),
// coloured with the dashboard's ui-* tokens.
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { List, ListItem, Paragraph, Text, View } from "@acme/ui/html/host"
import { useStore } from "@acme/ui/use-instance-store"

import { ActionButton, Field, InlineMessage, Panel, SelectField, SmallForm, StateBlock, Tag } from "../pos/pos-ui"
import type { Driver, StaffDispatch } from "./delivery-api"
import { actionsFor, DETAIL, DRIVERS, FILTERS, formatAt, QUEUE, STATE_LABEL, STATE_TONE, timelineLabel } from "./delivery-copy"
import type { DeliveryController, DeliveryPageState, StoreApi } from "./delivery-store"

type Props = { store: StoreApi<DeliveryPageState>; controller: DeliveryController }

export function QueueSection({ store, controller }: Props) {
  const queue = useStore(store, (s) => s.queue)
  const filter = useStore(store, (s) => s.filter)
  const drivers = useStore(store, (s) => s.drivers)
  const refreshing = useStore(store, (s) => Boolean(s.pending.refresh))
  const driverName = (id: string | null) => (id ? (drivers?.find((d) => d.id === id)?.name ?? id) : QUEUE.noDriver)

  const columns: ColumnDef<StaffDispatch>[] = [
    { id: "order", header: QUEUE.order, accessorFn: (row) => row.order_id, cell: ({ row }) => <Text className="break-all font-mono">{row.original.order_id}</Text> },
    {
      id: "state",
      header: QUEUE.status,
      accessorFn: (row) => row.state,
      cell: ({ row }) => <Tag tone={row.original.needs_attention ? "red" : STATE_TONE[row.original.state]}>{STATE_LABEL[row.original.state]}</Tag>,
    },
    { id: "driver", header: QUEUE.driver, accessorFn: (row) => driverName(row.driver_id) },
    { id: "placed", header: QUEUE.placed, accessorFn: (row) => row.created_at ?? "", cell: ({ row }) => formatAt(row.original.created_at, row.original.time_zone) },
    {
      id: "open",
      header: QUEUE.actions,
      enableSorting: false,
      cell: ({ row }) => <ActionButton label={QUEUE.open} accessibleName={QUEUE.openName(row.original.order_id)} onPress={() => void controller.open(row.original.id)} />,
    },
  ]

  return (
    <Panel
      id="delivery-queue"
      heading={QUEUE.heading}
      busy={refreshing}
      actions={<ActionButton label={QUEUE.refresh} busyLabel={QUEUE.refreshing} busy={refreshing} onPress={() => void controller.refresh()} />}
    >
      <View className="max-w-xs">
        <SelectField id="delivery-filter" label={QUEUE.filterLabel} value={filter} onChange={(value) => void controller.setFilter(FILTERS.find((f) => f.value === value)?.value ?? "open")} options={FILTERS} />
      </View>
      <DataTable
        data={queue ?? []}
        columns={columns}
        caption={QUEUE.heading}
        getRowId={(row) => row.id}
        loading={!queue}
        layout="records"
        emptyState={<StateBlock title={QUEUE.empty.title} body={QUEUE.empty.body} />}
        mode={{ kind: "client" }}
      />
    </Panel>
  )
}

export function DetailSection({ store, controller }: Props) {
  const d = useStore(store, (s) => s.selected)
  const drivers = useStore(store, (s) => s.drivers)
  const pending = useStore(store, (s) => s.pending)
  const assignTo = useStore(store, (s) => s.assignTo)
  const recipient = useStore(store, (s) => s.recipient)
  const confirmCancel = useStore(store, (s) => s.confirmCancel)

  if (!d) {
    return (
      <Panel id="delivery-detail" heading={DETAIL.heading}>
        <StateBlock title={DETAIL.none.title} body={DETAIL.none.body} />
      </Panel>
    )
  }

  const can = actionsFor(d)
  const active = (drivers ?? []).filter((driver) => driver.active)
  const busy = Object.keys(pending).some((k) => ["assign", "collected", "delivered", "cancel", "retry"].includes(k))
  return (
    <Panel
      id="delivery-detail"
      heading={`${DETAIL.heading}: ${d.order_id}`}
      description={d.time_zone ? DETAIL.timesIn(d.time_zone) : undefined}
      actions={<Tag tone={d.needs_attention ? "red" : STATE_TONE[d.state]}>{STATE_LABEL[d.state]}</Tag>}
    >
      {d.last_error === "fulfillment_failed" ? <InlineMessage tone="error">{DETAIL.fulfillmentFailed}</InlineMessage> : null}
      {can.retry ? <ActionButton label={DETAIL.retry} busyLabel={DETAIL.retrying} busy={Boolean(pending.retry)} disabled={busy} onPress={() => void controller.retry()} /> : null}

      {can.assign ? (
        active.length ? (
          <SmallForm label={DETAIL.assign} onSubmit={() => void controller.assign()} className="max-w-sm">
            <SelectField
              id="delivery-assign"
              label={DETAIL.assignLabel}
              value={assignTo}
              onChange={controller.setAssignTo}
              options={[{ value: "", label: DETAIL.choose }, ...active.map((driver) => ({ value: driver.id, label: `${driver.name} (${DRIVERS.load(driver.open_jobs, driver.max_open_jobs)})` }))]}
            />
            <ActionButton type="submit" variant="primary" label={DETAIL.assign} busyLabel={DETAIL.assigning} busy={Boolean(pending.assign)} disabled={busy || !assignTo || assignTo === d.driver_id} />
          </SmallForm>
        ) : (
          <InlineMessage tone="muted">{DETAIL.noDrivers}</InlineMessage>
        )
      ) : null}

      {can.collected ? <ActionButton label={DETAIL.collected} busyLabel={DETAIL.collecting} busy={Boolean(pending.collected)} disabled={busy} onPress={() => void controller.collected()} /> : null}

      {can.delivered ? (
        <SmallForm label={DETAIL.delivered} onSubmit={() => void controller.delivered()} className="max-w-sm">
          <Field id="delivery-recipient" label={DETAIL.recipientLabel} hint={DETAIL.recipientHint} value={recipient} onChange={controller.setRecipient} maxLength={80} autoComplete="off" required />
          <ActionButton type="submit" variant="primary" label={DETAIL.delivered} busyLabel={DETAIL.delivering} busy={Boolean(pending.delivered)} disabled={busy || !recipient.trim()} />
        </SmallForm>
      ) : null}

      {d.proof?.recipient_name && d.proof.delivered_at ? <Paragraph className="txt-small text-ui-fg-base">{DETAIL.proof(d.proof.recipient_name, formatAt(d.proof.delivered_at, d.time_zone))}</Paragraph> : null}

      {can.cancel ? (
        confirmCancel ? (
          <View role="group" aria-label={DETAIL.cancelConfirm} className="flex flex-col gap-2">
            <Text className="txt-compact-small text-ui-fg-base">{DETAIL.cancelConfirm}</Text>
            <View className="flex flex-wrap gap-2">
              <ActionButton variant="danger" label={DETAIL.cancel} busyLabel={DETAIL.cancelling} busy={Boolean(pending.cancel)} disabled={busy} onPress={() => void controller.cancel()} />
              <ActionButton label={DETAIL.keep} onPress={() => controller.askCancel(false)} />
            </View>
          </View>
        ) : (
          <ActionButton label={DETAIL.cancel} disabled={busy} onPress={() => controller.askCancel(true)} />
        )
      ) : null}

      <View className="flex flex-col gap-2">
        <Text className="txt-compact-small-plus text-ui-fg-base">{DETAIL.timeline}</Text>
        <List className="flex flex-col gap-1">
          {(d.timeline ?? []).map((entry, i) => (
            <ListItem key={`${entry.status}-${entry.at}-${i}`} className={`txt-small flex flex-wrap gap-x-2 ${entry.applied ? "text-ui-fg-base" : "text-ui-fg-muted"}`}>
              <Text>{formatAt(entry.at, d.time_zone)}</Text>
              <Text>{timelineLabel(entry)}</Text>
            </ListItem>
          ))}
        </List>
      </View>
    </Panel>
  )
}

export function DriversSection({ store, controller }: Props) {
  const drivers = useStore(store, (s) => s.drivers)
  const pending = useStore(store, (s) => s.pending)
  const name = useStore(store, (s) => s.driverName)
  const limit = useStore(store, (s) => s.driverLimit)
  const error = useStore(store, (s) => s.driverError)

  const columns: ColumnDef<Driver>[] = [
    { id: "name", header: DRIVERS.nameLabel, accessorFn: (row) => row.name },
    {
      id: "load",
      header: DRIVERS.limitLabel,
      accessorFn: (row) => row.open_jobs,
      cell: ({ row }) => (row.original.active ? DRIVERS.load(row.original.open_jobs, row.original.max_open_jobs) : <Tag tone="neutral">{DRIVERS.inactive}</Tag>),
    },
    {
      id: "rota",
      header: QUEUE.actions,
      enableSorting: false,
      cell: ({ row }) => {
        const driver = row.original
        return (
          <ActionButton
            label={driver.active ? DRIVERS.deactivate : DRIVERS.activate}
            accessibleName={driver.active ? DRIVERS.deactivateName(driver.name) : DRIVERS.activateName(driver.name)}
            busy={Boolean(pending[`driver:${driver.id}`])}
            onPress={() => void controller.setDriverActive(driver.id, !driver.active)}
          />
        )
      },
    },
  ]

  return (
    <Panel id="delivery-drivers" heading={DRIVERS.heading} description={DRIVERS.description}>
      <DataTable
        data={drivers ?? []}
        columns={columns}
        caption={DRIVERS.heading}
        getRowId={(row) => row.id}
        loading={!drivers}
        layout="records"
        emptyState={<StateBlock title={DRIVERS.empty.title} body={DRIVERS.empty.body} />}
        mode={{ kind: "client" }}
      />
      <SmallForm label={DRIVERS.add} onSubmit={() => void controller.addDriver()} className="max-w-sm">
        <Field id="delivery-driver-name" label={DRIVERS.nameLabel} value={name} onChange={controller.setDriverName} maxLength={80} required error={error === DRIVERS.nameRequired ? error : null} />
        <Field id="delivery-driver-limit" label={DRIVERS.limitLabel} hint={DRIVERS.limitHint} value={limit} onChange={controller.setDriverLimit} inputMode="decimal" error={error === DRIVERS.limitInvalid ? error : null} />
        <ActionButton type="submit" label={DRIVERS.add} busyLabel={DRIVERS.adding} busy={Boolean(pending.addDriver)} />
      </SmallForm>
    </Panel>
  )
}
