// Attendees: everyone holding a ticket for a session, searchable and
// filterable, with refunds (one sale at a time, confirmed in place) and
// upgrades (held here, paid at the box office).
import { Paragraph, Text, View } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useStore } from "@acme/ui/use-instance-store"

import type { TicketingAttendeeListResponse, TicketingCredentialStatus } from "../../../../../../packages/commerce/ticketing/contract"
import { dataOf, isLoading } from "./ticketing-api"
import { ATTENDEES, CHANNEL, CREDENTIAL_STATUS, EVENTS, formatDateTime, money, options, PAGE, sessionLabel } from "./ticketing-copy"
import { ATTENDEES_PAGE, catalogueEvents, findEventOfSession, type StoreApi, type TicketingController, type TicketingPageState } from "./ticketing-store"
import { FailureBlock, Pager, WriteError } from "./ticketing-ui"
import { ActionButton, Field, InlineMessage, Panel, SelectField, StateBlock, Tag, type Tone } from "../pos/pos-ui"

interface Props {
  page: StoreApi<TicketingPageState>
  controller: TicketingController
}

type Attendee = TicketingAttendeeListResponse["attendees"][number]

const STATUS_TONE: Readonly<Record<TicketingCredentialStatus, Tone>> = { active: "blue", admitted: "green", revoked: "neutral" }

export function AttendeesSection({ page, controller }: Props) {
  const events = useStore(page, catalogueEvents)
  const catalogue = useStore(page, (s) => s.catalogue)
  const sessionId = useStore(page, (s) => s.attSessionId)
  const draft = useStore(page, (s) => s.attQueryDraft)
  const query = useStore(page, (s) => s.attQuery)
  const status = useStore(page, (s) => s.attStatus)
  const offset = useStore(page, (s) => s.attOffset)
  const remote = useStore(page, (s) => s.attendees)
  const selected = useStore(page, (s) => s.attSelected)
  const refundOpen = useStore(page, (s) => s.refundOpen)
  const refundDone = useStore(page, (s) => s.refundDone)
  const upgradeFor = useStore(page, (s) => s.upgradeFor)
  const online = useStore(page, (s) => s.online)
  const data = dataOf(remote)
  const rows = data?.attendees ?? []
  const event = findEventOfSession(events, sessionId)
  const filtered = Boolean(query || status)

  const sessionOptions = events.flatMap((e) => e.sessions.map((s) => ({ value: s.id, label: sessionLabel(e.title, s.starts_at, e.venue.time_zone) })))
  const selectedRows = rows.filter((row) => selected.includes(row.credential_id))
  const oneOrder = new Set(selectedRows.map((row) => row.order_id)).size <= 1
  const upgradeTargets = (row: Attendee) => {
    const source = event?.ticket_types.find((t) => t.id === row.ticket_type.id)
    return (source?.upgrade_to ?? []).flatMap((id) => {
      const target = event?.ticket_types.find((t) => t.id === id)
      return target ? [target] : []
    })
  }

  const columns: ColumnDef<Attendee>[] = [
    { id: "email", header: ATTENDEES.email, accessorFn: (row) => row.holder_email ?? "", cell: ({ row }) => <Text className="txt-compact-small text-ui-fg-base">{row.original.holder_email ?? ATTENDEES.noEmail}</Text> },
    { id: "type", header: ATTENDEES.ticketType, accessorFn: (row) => row.ticket_type.name },
    { id: "seat", header: ATTENDEES.seat, accessorFn: (row) => (row.seat ? `${row.seat.row}${row.seat.number}` : PAGE.none) },
    { id: "admits", header: ATTENDEES.admits, accessorFn: (row) => row.admits },
    { id: "status", header: ATTENDEES.statusCol, accessorFn: (row) => row.status, cell: ({ row }) => <Tag tone={STATUS_TONE[row.original.status]}>{CREDENTIAL_STATUS[row.original.status]}</Tag> },
    { id: "admitted", header: ATTENDEES.admittedAt, accessorFn: (row) => row.admitted_at ?? "", cell: ({ row }) => <Text className="tabular-nums">{formatDateTime(row.original.admitted_at, event?.venue.time_zone)}</Text> },
    { id: "channel", header: ATTENDEES.channel, accessorFn: (row) => CHANNEL[row.channel] },
    { id: "order", header: ATTENDEES.order, enableSorting: false, accessorFn: (row) => row.order_id },
    {
      id: "actions",
      header: ATTENDEES.actions,
      enableSorting: false,
      cell: ({ row }) => {
        const who = row.original.holder_email ?? row.original.credential_id
        const active = row.original.status === "active"
        return (
          <View className="flex gap-2">
            <ActionButton
              label={ATTENDEES.upgrade}
              accessibleName={ATTENDEES.upgradeName(who)}
              disabled={!online || !active}
              onPress={() => controller.openUpgrade(row.original.credential_id, upgradeTargets(row.original)[0]?.id ?? "")}
            />
            <ActionButton label={ATTENDEES.refund} accessibleName={ATTENDEES.refundName(who)} disabled={!online || !active} onPress={() => controller.openRefund([row.original.credential_id])} />
          </View>
        )
      },
    },
  ]

  const upgradeRow = upgradeFor ? rows.find((row) => row.credential_id === upgradeFor) : undefined

  return (
    <Panel id="tix-attendees" heading={ATTENDEES.heading} description={ATTENDEES.description} busy={remote.status === "loading"}>
      {catalogue.status === "failed" ? <FailureBlock error={catalogue.error} what={EVENTS.unavailable} route="GET /admin/ticketing/events" onRetry={() => void controller.loadCatalogue()} /> : null}
      <View className="grid gap-3 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)_minmax(0,12rem)]">
        <SelectField
          id="tix-att-session"
          label={ATTENDEES.session}
          value={sessionId}
          onChange={(value) => controller.selectAttendeeSession(value)}
          options={[{ value: "", label: ATTENDEES.pickSession }, ...sessionOptions]}
        />
        <View className="flex items-end gap-2">
          <Field
            id="tix-att-search"
            label={ATTENDEES.search}
            hint={ATTENDEES.searchHint}
            type="search"
            inputMode="search"
            value={draft}
            disabled={!sessionId}
            onChange={(value) => controller.patch({ attQueryDraft: value })}
            onEnter={controller.searchAttendees}
            className="flex-1"
          />
          <ActionButton label={ATTENDEES.searchButton} disabled={!sessionId} onPress={controller.searchAttendees} />
        </View>
        <SelectField
          id="tix-att-status"
          label={ATTENDEES.status}
          value={status}
          disabled={!sessionId}
          onChange={(value) => controller.setAttendeeStatus(value === "active" || value === "admitted" || value === "revoked" ? value : "")}
          options={[{ value: "", label: ATTENDEES.allStatuses }, ...options(CREDENTIAL_STATUS)]}
        />
      </View>
      {!sessionId ? <StateBlock title={ATTENDEES.pickSession} /> : null}
      {refundDone ? <InlineMessage tone="success">{refundDone}</InlineMessage> : null}
      {sessionId && remote.status === "failed" ? (
        <FailureBlock error={remote.error} what={ATTENDEES.unavailable} route={`GET /admin/ticketing/sessions/${sessionId}/attendees`} onRetry={() => void controller.loadAttendees(offset)} />
      ) : null}
      {sessionId && !(remote.status === "failed" && !data) ? (
        <DataTable
          data={rows}
          columns={columns}
          caption={ATTENDEES.caption}
          getRowId={(row) => row.credential_id}
          loading={!data && isLoading(remote)}
          selection={{ selectedIds: selected, onSelectedIdsChange: (ids) => controller.patch({ attSelected: ids, refundOpen: false, refundDone: null }) }}
          emptyState={filtered ? <StateBlock title={ATTENDEES.emptyFilteredTitle} body={ATTENDEES.emptyFilteredBody} /> : <StateBlock title={ATTENDEES.emptyTitle} />}
        />
      ) : null}
      {selected.length > 0 && !refundOpen ? (
        <View className="flex flex-wrap items-center gap-3">
          <ActionButton label={ATTENDEES.refundSelected(selected.length)} variant="danger" disabled={!online || !oneOrder} onPress={() => controller.openRefund(selected)} />
          {!oneOrder ? <Text className="txt-compact-small text-ui-fg-subtle">{ATTENDEES.oneOrder}</Text> : null}
        </View>
      ) : null}
      {refundOpen ? <RefundConfirm page={page} controller={controller} /> : null}
      {upgradeRow ? <UpgradePicker page={page} controller={controller} row={upgradeRow} targets={upgradeTargets(upgradeRow)} /> : null}
      {data ? <Pager offset={offset} pageSize={ATTENDEES_PAGE} count={data.count} busy={remote.status === "loading"} onPage={(next) => void controller.loadAttendees(next)} /> : null}
    </Panel>
  )
}

function RefundConfirm({ page, controller }: Props) {
  const ids = useStore(page, (s) => s.attSelected)
  const reason = useStore(page, (s) => s.refundReason)
  const touched = useStore(page, (s) => s.refundTouched)
  const busy = useStore(page, (s) => s.refundBusy)
  const error = useStore(page, (s) => s.refundError)
  const online = useStore(page, (s) => s.online)
  const currency = dataOf(useStore(page, (s) => s.currency))
  const count = ids.length
  const submit = () =>
    void controller.refund(ids, currency ?? "", (amount, code, refunded) => ATTENDEES.refunded(code ? money(amount, code) : String(amount), refunded))
  return (
    <View role="group" aria-labelledby="tix-refund-title" className="flex flex-col gap-3 rounded-lg bg-ui-bg-subtle p-4 shadow-borders-base">
      <Text id="tix-refund-title" className="txt-compact-medium-plus text-ui-fg-base">
        {ATTENDEES.refundQuestion(count)}
      </Text>
      <Paragraph className="txt-small text-ui-fg-subtle">{ATTENDEES.refundConsequence}</Paragraph>
      <Field
        id="tix-refund-reason"
        label={ATTENDEES.reason}
        hint={ATTENDEES.reasonHint}
        value={reason}
        maxLength={192}
        autoFocus
        required
        error={touched && !reason.trim() ? ATTENDEES.reasonRequired : null}
        onChange={(value) => controller.patch({ refundReason: value })}
        onEnter={submit}
      />
      <WriteError error={error} />
      <View className="flex flex-wrap gap-2">
        <ActionButton label={ATTENDEES.refundSelected(count)} busyLabel={ATTENDEES.refunding} busy={busy} variant="danger" disabled={!online} onPress={submit} />
        <ActionButton label={ATTENDEES.keep} disabled={busy} onPress={() => controller.patch({ refundOpen: false, refundError: null })} />
      </View>
    </View>
  )
}

function UpgradePicker({ page, controller, row, targets }: Props & { row: Attendee; targets: { id: string; name: string }[] }) {
  const target = useStore(page, (s) => s.upgradeTarget)
  const busy = useStore(page, (s) => s.upgradeBusy)
  const error = useStore(page, (s) => s.upgradeError)
  const online = useStore(page, (s) => s.online)
  return (
    <View role="group" aria-labelledby="tix-upgrade-title" className="flex flex-col gap-3 rounded-lg bg-ui-bg-subtle p-4 shadow-borders-base">
      <Text id="tix-upgrade-title" className="txt-compact-medium-plus text-ui-fg-base">
        {ATTENDEES.upgradeHeading} · {row.holder_email ?? row.credential_id}
      </Text>
      {row.status !== "active" ? <Paragraph className="txt-small text-ui-fg-subtle">{ATTENDEES.upgradeNotActive}</Paragraph> : null}
      {targets.length === 0 ? (
        <Paragraph className="txt-small text-ui-fg-subtle">{ATTENDEES.upgradeNone}</Paragraph>
      ) : (
        <View className="w-full sm:w-72">
          <SelectField id="tix-upgrade-target" label={ATTENDEES.upgradeTo} value={target} onChange={(value) => controller.patch({ upgradeTarget: value })} options={targets.map((t) => ({ value: t.id, label: t.name }))} />
        </View>
      )}
      <WriteError error={error} />
      <View className="flex flex-wrap gap-2">
        {targets.length ? (
          <ActionButton
            label={ATTENDEES.upgradeHold}
            busyLabel={ATTENDEES.upgradeHolding}
            busy={busy}
            variant="primary"
            disabled={!online || !target || row.status !== "active"}
            onPress={() => void controller.holdUpgrade(row.holder_email)}
          />
        ) : null}
        <ActionButton label={ATTENDEES.upgradeCancel} disabled={busy} onPress={() => controller.patch({ upgradeFor: null, upgradeError: null })} />
      </View>
    </View>
  )
}
