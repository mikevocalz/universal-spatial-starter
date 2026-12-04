// Events: the list, one event's detail (sessions on the shared calendar,
// ticket types, add-ons) and the forms that create and change them. Every
// write answers the full object, which replaces what the page shows.
import { useMemo } from "react"
import { Text, View } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useAppForm } from "@acme/ui/admin/form"
import { AdminSchedule, type CalendarEntry } from "@acme/ui/admin/schedule"
import { useStore } from "@acme/ui/use-instance-store"

import type {
  TicketingEvent,
  TicketingEventKind,
  TicketingEventStatus,
  TicketingRefundPolicy,
  TicketingSession,
  TicketingSessionStatus,
  TicketingTicketKind,
  TicketingTicketType,
  TicketingVenue,
} from "../../../../../../packages/commerce/ticketing/contract"
import { parseMinor } from "../../../../../../packages/commerce/square-pos/copy"
import { minorUnitDigits } from "../../../../../../packages/commerce/src/money"
import { dataOf, isLoading } from "./ticketing-api"
import {
  ADD_ON_KIND,
  ADD_ONS,
  EVENT_KIND,
  EVENT_STATUS,
  EVENTS,
  formatDateTime,
  moneyOrNone,
  options,
  PAGE,
  REFUND_POLICY,
  SECTION_KIND,
  SESSION_STATUS,
  SESSIONS,
  TICKET_KIND,
  TICKET_TYPES,
} from "./ticketing-copy"
import { EVENTS_PAGE, zonedMinute, type StoreApi, type TicketingController, type TicketingPageState } from "./ticketing-store"
import { FailureBlock, FormFrame, Notice, Pager, WriteError } from "./ticketing-ui"
import { ActionButton, Field, Panel, SelectField, StateBlock, Status, Tag, type Tone } from "../pos/pos-ui"

interface Props {
  page: StoreApi<TicketingPageState>
  controller: TicketingController
}

export const EVENT_TONE: Readonly<Record<TicketingEventStatus, Tone>> = { draft: "neutral", on_sale: "green", closed: "neutral" }
const SESSION_TONE: Readonly<Record<TicketingSessionStatus, Tone>> = { scheduled: "blue", cancelled: "neutral" }

const required = (message: string) => ({ value }: { value: string }) => (value.trim() ? undefined : message)
const wholeAbove = (min: number, message: string) => ({ value }: { value: string }) => (/^\d+$/.test(value.trim()) && Number(value) >= min ? undefined : message)

/** Minor units → the plain amount a price field shows ("45.50"). */
function majorText(amount: number, currency: string): string {
  const digits = minorUnitDigits(currency)
  return (amount / 10 ** digits).toFixed(digits)
}

/** ISO → the value a datetime-local input shows, in the browser's time zone. */
function localInput(iso: string | null): string {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** A datetime-local value → ISO, or null when empty or unreadable. */
function isoFromLocal(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function EventsSection({ page, controller }: Props) {
  const eventId = useStore(page, (s) => s.eventId)
  return eventId ? <EventDetail page={page} controller={controller} /> : <EventList page={page} controller={controller} />
}

// ---------------------------------------------------------------- list

function EventList({ page, controller }: Props) {
  const list = useStore(page, (s) => s.eventList)
  const status = useStore(page, (s) => s.eventStatus)
  const offset = useStore(page, (s) => s.eventOffset)
  const editing = useStore(page, (s) => s.eventEditing)
  const venues = useStore(page, (s) => s.venues)
  const online = useStore(page, (s) => s.online)
  const data = dataOf(list)
  const venueRows = dataOf(venues) ?? []
  const noVenue = venues.status === "ready" && venueRows.length === 0

  const columns: ColumnDef<TicketingEvent>[] = [
    { id: "title", header: EVENTS.title, accessorFn: (row) => row.title, cell: ({ row }) => <Text className="txt-compact-small-plus text-ui-fg-base">{row.original.title}</Text> },
    { id: "kind", header: EVENTS.kind, accessorFn: (row) => EVENT_KIND[row.kind] },
    { id: "venue", header: EVENTS.venue, accessorFn: (row) => row.venue.name },
    { id: "status", header: EVENTS.status, accessorFn: (row) => row.status, cell: ({ row }) => <Tag tone={EVENT_TONE[row.original.status]}>{EVENT_STATUS[row.original.status]}</Tag> },
    { id: "sessions", header: EVENTS.sessions, accessorFn: (row) => row.sessions.length, cell: ({ row }) => <Text className="tabular-nums">{row.original.sessions.length}</Text> },
    {
      id: "actions",
      header: EVENTS.actions,
      enableSorting: false,
      cell: ({ row }) => <ActionButton label={EVENTS.open} accessibleName={EVENTS.openName(row.original.title)} onPress={() => void controller.openEvent(row.original.id)} />,
    },
  ]

  return (
    <Panel
      id="tix-events"
      heading={EVENTS.heading}
      description={EVENTS.description}
      busy={list.status === "loading"}
      actions={
        <View className="flex flex-wrap items-end gap-2">
          <View className="w-44">
            <SelectField
              id="tix-event-status"
              label={EVENTS.statusFilter}
              value={status}
              onChange={(value) => controller.setEventStatus(value === "draft" || value === "on_sale" || value === "closed" ? value : "")}
              options={[{ value: "", label: EVENTS.allStatuses }, ...options(EVENT_STATUS)]}
            />
          </View>
          <ActionButton label={PAGE.reload} onPress={() => void controller.loadEvents(offset)} />
          <ActionButton label={EVENTS.create} variant="primary" disabled={noVenue || !online || editing === "new"} onPress={() => controller.patch({ eventEditing: "new", notice: null })} />
        </View>
      }
    >
      {noVenue ? <StateBlock title={EVENTS.noVenue} action={<ActionButton label={EVENTS.goToVenues} onPress={() => controller.selectSection("venues")} />} /> : null}
      {editing === "new" ? <EventForm page={page} controller={controller} event={null} venues={venueRows} /> : null}
      {list.status === "failed" ? <FailureBlock error={list.error} what={EVENTS.unavailable} route="GET /admin/ticketing/events" onRetry={() => void controller.loadEvents(offset)} /> : null}
      {list.status === "failed" && !data ? null : (
        <DataTable
          data={data?.events ?? []}
          columns={columns}
          caption={EVENTS.caption}
          getRowId={(row) => row.id}
          loading={!data && isLoading(list)}
          emptyState={<StateBlock title={status ? EVENTS.emptyFilteredTitle : EVENTS.emptyTitle} body={status ? undefined : EVENTS.emptyBody} />}
        />
      )}
      {data ? <Pager offset={offset} pageSize={EVENTS_PAGE} count={data.count} busy={list.status === "loading"} onPage={(next) => void controller.loadEvents(next)} /> : null}
    </Panel>
  )
}

// ---------------------------------------------------------------- event form

function EventForm({ page, controller, event, venues }: Props & { event: TicketingEvent | null; venues: readonly TicketingVenue[] }) {
  const error = useStore(page, (s) => s.formErrors.event)
  const form = useAppForm({
    defaultValues: {
      venue_id: event?.venue.id ?? venues[0]?.id ?? "",
      title: event?.title ?? "",
      kind: (event?.kind ?? "collection_launch") as TicketingEventKind,
      description: "",
      status: (event?.status ?? "draft") as TicketingEventStatus,
    },
    onSubmit: async ({ value }) => {
      if (event) await controller.updateEvent(event.id, { title: value.title.trim(), status: value.status }, EVENTS.saved)
      else
        await controller.createEvent({
          venue_id: value.venue_id,
          title: value.title.trim(),
          kind: value.kind,
          status: value.status,
          ...(value.description.trim() ? { description: value.description.trim() } : {}),
        })
    },
  })
  return (
    <FormFrame id="tix-event-form" heading={event ? EVENTS.editHeading : EVENTS.createHeading}>
      <View className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="title" validators={{ onChange: required(EVENTS.titleRequired) }}>
          {(field) => <field.TextField label={EVENTS.title} required autoFocus maxLength={200} />}
        </form.AppField>
        {event ? null : (
          <form.AppField name="venue_id" validators={{ onChange: required(EVENTS.venueRequired) }}>
            {(field) => <field.Select label={EVENTS.venue} required options={venues.map((v) => ({ value: v.id, label: v.name }))} />}
          </form.AppField>
        )}
        {event ? null : <form.AppField name="kind">{(field) => <field.Select label={EVENTS.kind} options={options(EVENT_KIND)} />}</form.AppField>}
        <form.AppField name="status">{(field) => <field.Select label={EVENTS.status} options={options(EVENT_STATUS)} />}</form.AppField>
      </View>
      {event ? null : <form.AppField name="description">{(field) => <field.Textarea label={EVENTS.descriptionField} hint={EVENTS.descriptionHint} maxLength={2000} />}</form.AppField>}
      <WriteError error={error} />
      <View className="flex flex-wrap gap-2">
        <form.AppForm>
          <form.SubmitButton title={PAGE.save} />
        </form.AppForm>
        <ActionButton label={PAGE.cancel} onPress={() => controller.patch({ eventEditing: null, formErrors: {} })} />
      </View>
    </FormFrame>
  )
}

// ---------------------------------------------------------------- detail

function EventDetail({ page, controller }: Props) {
  const detail = useStore(page, (s) => s.eventDetail)
  const editing = useStore(page, (s) => s.eventEditing)
  const notice = useStore(page, (s) => s.notice)
  const online = useStore(page, (s) => s.online)
  const eventId = useStore(page, (s) => s.eventId)
  const event = dataOf(detail)

  if (!event) {
    return (
      <Panel id="tix-event" heading={EVENTS.heading} actions={<ActionButton label={EVENTS.back} onPress={controller.closeEvent} />}>
        {detail.status === "failed" ? (
          <FailureBlock error={detail.error} what={EVENTS.detailUnavailable} route={`GET /admin/ticketing/events/${eventId ?? ":id"}`} onRetry={() => void controller.reloadEvent()} />
        ) : (
          <Status>{PAGE.loading}</Status>
        )}
      </Panel>
    )
  }

  return (
    <View className="flex flex-col gap-3">
      <Panel
        id="tix-event"
        heading={event.title}
        busy={detail.status === "loading"}
        description={`${EVENT_KIND[event.kind]} · ${event.venue.name}`}
        actions={
          <View className="flex flex-wrap items-center gap-2">
            <Tag tone={EVENT_TONE[event.status]}>{EVENT_STATUS[event.status]}</Tag>
            <ActionButton label={EVENTS.edit} disabled={!online || editing === "edit"} onPress={() => controller.patch({ eventEditing: "edit", notice: null })} />
            <ActionButton label={EVENTS.back} onPress={controller.closeEvent} />
          </View>
        }
      >
        {detail.status === "failed" ? <FailureBlock error={detail.error} what={EVENTS.detailUnavailable} route={`GET /admin/ticketing/events/${event.id}`} onRetry={() => void controller.reloadEvent()} /> : null}
        {editing === "edit" ? <EventForm key={`${event.id}:${event.title}:${event.status}`} page={page} controller={controller} event={event} venues={[event.venue]} /> : null}
        {notice?.form === "event" ? <Notice>{notice.text}</Notice> : null}
        <Text className="txt-compact-small text-ui-fg-subtle">
          {EVENTS.product}: {event.product_id}
        </Text>
      </Panel>
      <SessionsPanel page={page} controller={controller} event={event} />
      <TicketTypesPanel page={page} controller={controller} event={event} />
      <AddOnsPanel page={page} controller={controller} event={event} />
    </View>
  )
}

// ---------------------------------------------------------------- sessions

function SessionsPanel({ page, controller, event }: Props & { event: TicketingEvent }) {
  const editing = useStore(page, (s) => s.sessionEditing)
  const day = useStore(page, (s) => s.scheduleDay)
  const loading = useStore(page, (s) => s.eventDetail.status === "loading")
  const notice = useStore(page, (s) => s.notice)
  const online = useStore(page, (s) => s.online)
  const zone = event.venue.time_zone

  const entries = useMemo<CalendarEntry[]>(
    () =>
      event.sessions.flatMap((session) => {
        const start = zonedMinute(session.starts_at, zone)
        if (start.day !== day) return []
        const end = zonedMinute(session.ends_at, zone)
        return [
          {
            id: session.id,
            resourceId: event.venue.id,
            resourceLabel: event.venue.name,
            title: event.title,
            status: SESSION_STATUS[session.status],
            startMinute: start.minute,
            // A session that runs past midnight is drawn to the end of this day.
            endMinute: end.day === day ? Math.max(end.minute, start.minute + 15) : 1440,
            timeZone: zone,
          },
        ]
      }),
    [event, day, zone],
  )

  const columns: ColumnDef<TicketingSession>[] = [
    { id: "starts", header: SESSIONS.starts, accessorFn: (row) => row.starts_at, cell: ({ row }) => <Text className="tabular-nums">{formatDateTime(row.original.starts_at, zone)}</Text> },
    { id: "ends", header: SESSIONS.ends, accessorFn: (row) => row.ends_at, cell: ({ row }) => <Text className="tabular-nums">{formatDateTime(row.original.ends_at, zone)}</Text> },
    { id: "capacity", header: SESSIONS.capacity, accessorFn: (row) => row.capacity, cell: ({ row }) => <Text className="tabular-nums">{row.original.capacity}</Text> },
    { id: "close", header: SESSIONS.salesClose, accessorFn: (row) => row.sales_close_at ?? "", cell: ({ row }) => <Text className="tabular-nums">{formatDateTime(row.original.sales_close_at, zone)}</Text> },
    { id: "status", header: SESSIONS.status, accessorFn: (row) => row.status, cell: ({ row }) => <Tag tone={SESSION_TONE[row.original.status]}>{SESSION_STATUS[row.original.status]}</Tag> },
    {
      id: "edit",
      header: EVENTS.actions,
      enableSorting: false,
      cell: ({ row }) => (
        <ActionButton
          label={SESSIONS.edit}
          accessibleName={SESSIONS.editName(formatDateTime(row.original.starts_at, zone))}
          disabled={!online}
          onPress={() => controller.patch({ sessionEditing: row.original.id, notice: null })}
        />
      ),
    },
  ]

  const editingSession = editing && editing !== "new" ? event.sessions.find((s) => s.id === editing) ?? null : null

  return (
    <Panel
      id="tix-sessions"
      heading={SESSIONS.heading}
      actions={<ActionButton label={SESSIONS.add} disabled={!online || editing === "new"} onPress={() => controller.patch({ sessionEditing: "new", notice: null })} />}
    >
      {editing ? <SessionForm key={editing} page={page} controller={controller} event={event} session={editingSession} /> : null}
      {notice?.form === "session" ? <Notice>{notice.text}</Notice> : null}
      {event.sessions.length === 0 ? (
        <StateBlock title={SESSIONS.empty} />
      ) : (
        <>
          <AdminSchedule
            day={day}
            onDayChange={(next) => controller.patch({ scheduleDay: next })}
            title={SESSIONS.scheduleTitle}
            description={SESSIONS.scheduleDescription(zone)}
            entries={entries}
            loading={loading}
            onRefresh={() => void controller.reloadEvent()}
          />
          <DataTable data={[...event.sessions]} columns={columns} caption={SESSIONS.caption} getRowId={(row) => row.id} selectedRowId={editingSession?.id} />
        </>
      )}
    </Panel>
  )
}

function SessionForm({ page, controller, event, session }: Props & { event: TicketingEvent; session: TicketingSession | null }) {
  const error = useStore(page, (s) => s.formErrors.session)
  const form = useAppForm({
    defaultValues: {
      starts_at: localInput(session?.starts_at ?? null),
      ends_at: localInput(session?.ends_at ?? null),
      capacity: session ? String(session.capacity) : "",
      sales_close_at: localInput(session?.sales_close_at ?? null),
      status: (session?.status ?? "scheduled") as TicketingSessionStatus,
    },
    onSubmit: async ({ value }) => {
      const starts = isoFromLocal(value.starts_at)
      const ends = isoFromLocal(value.ends_at)
      if (!starts || !ends) return
      const body = { starts_at: starts, ends_at: ends, capacity: Number(value.capacity), sales_close_at: isoFromLocal(value.sales_close_at) }
      await controller.saveSession(event.id, session?.id ?? null, session ? { ...body, status: value.status } : body)
    },
  })
  return (
    <FormFrame id="tix-session-form" heading={session ? SESSIONS.editHeading : SESSIONS.addHeading}>
      <View className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="starts_at" validators={{ onChange: ({ value }) => (isoFromLocal(value) ? undefined : SESSIONS.startsRequired) }}>
          {(field) => <field.TextField type="datetime-local" label={SESSIONS.starts} hint={SESSIONS.timesHint} required autoFocus />}
        </form.AppField>
        <form.AppField
          name="ends_at"
          validators={{
            onChangeListenTo: ["starts_at"],
            onChange: ({ value, fieldApi }) => {
              const ends = isoFromLocal(value)
              const starts = isoFromLocal(fieldApi.form.getFieldValue("starts_at"))
              return ends && starts && ends > starts ? undefined : SESSIONS.endsAfter
            },
          }}
        >
          {(field) => <field.TextField type="datetime-local" label={SESSIONS.ends} required />}
        </form.AppField>
        <form.AppField name="capacity" validators={{ onChange: wholeAbove(1, SESSIONS.capacityWhole) }}>
          {(field) => <field.TextField label={SESSIONS.capacity} hint={session ? SESSIONS.capacityHint : undefined} inputMode="numeric" required />}
        </form.AppField>
        <form.AppField name="sales_close_at">{(field) => <field.TextField type="datetime-local" label={SESSIONS.salesClose} hint={SESSIONS.salesCloseHint} />}</form.AppField>
        {session ? <form.AppField name="status">{(field) => <field.Select label={SESSIONS.status} options={options(SESSION_STATUS)} />}</form.AppField> : null}
      </View>
      <WriteError error={error} />
      <View className="flex flex-wrap gap-2">
        <form.AppForm>
          <form.SubmitButton title={PAGE.save} />
        </form.AppForm>
        <ActionButton label={PAGE.cancel} onPress={() => controller.patch({ sessionEditing: null, formErrors: {} })} />
      </View>
    </FormFrame>
  )
}

// ---------------------------------------------------------------- ticket types

function TicketTypesPanel({ page, controller, event }: Props & { event: TicketingEvent }) {
  const sessionId = useStore(page, (s) => s.ticketSessionId)
  const editing = useStore(page, (s) => s.ticketEditing)
  const notice = useStore(page, (s) => s.notice)
  const online = useStore(page, (s) => s.online)
  const zone = event.venue.time_zone
  const session = event.sessions.find((s) => s.id === sessionId) ?? event.sessions[0]
  const types = session ? event.ticket_types.filter((t) => t.session_id === session.id) : []
  const sectionName = (id: string) => event.venue.sections.find((s) => s.id === id)?.name ?? id
  const typeName = (id: string) => event.ticket_types.find((t) => t.id === id)?.name ?? id

  const columns: ColumnDef<TicketingTicketType>[] = [
    { id: "name", header: TICKET_TYPES.name, accessorFn: (row) => row.name, cell: ({ row }) => <Text className="txt-compact-small-plus text-ui-fg-base">{row.original.name}</Text> },
    { id: "kind", header: TICKET_TYPES.kind, accessorFn: (row) => TICKET_KIND[row.kind] },
    { id: "section", header: TICKET_TYPES.section, accessorFn: (row) => sectionName(row.section_id) },
    {
      id: "price",
      header: TICKET_TYPES.price,
      accessorFn: (row) => row.price?.amount ?? -1,
      cell: ({ row }) => (row.original.price ? <Text className="tabular-nums">{moneyOrNone(row.original.price)}</Text> : <Tag tone="orange">{TICKET_TYPES.noPrice}</Tag>),
    },
    { id: "admits", header: TICKET_TYPES.admits, accessorFn: (row) => row.admits },
    { id: "allotment", header: TICKET_TYPES.allotment, accessorFn: (row) => row.allotment },
    { id: "refunds", header: TICKET_TYPES.refunds, accessorFn: (row) => REFUND_POLICY[row.refund_policy] },
    { id: "upgrades", header: TICKET_TYPES.upgrades, enableSorting: false, accessorFn: (row) => (row.upgrade_to.length ? row.upgrade_to.map(typeName).join(", ") : TICKET_TYPES.noUpgrades) },
    {
      id: "edit",
      header: EVENTS.actions,
      enableSorting: false,
      cell: ({ row }) => (
        <ActionButton label={TICKET_TYPES.edit} accessibleName={TICKET_TYPES.editName(row.original.name)} disabled={!online} onPress={() => controller.patch({ ticketEditing: row.original.id, notice: null })} />
      ),
    },
  ]

  const editingType = editing && editing !== "new" ? types.find((t) => t.id === editing) ?? null : null

  return (
    <Panel
      id="tix-ticket-types"
      heading={TICKET_TYPES.heading}
      actions={
        session ? (
          <View className="flex flex-wrap items-end gap-2">
            <View className="w-64">
              <SelectField
                id="tix-ticket-session"
                label={TICKET_TYPES.sessionLabel}
                value={session.id}
                onChange={(value) => controller.patch({ ticketSessionId: value, ticketEditing: null })}
                options={event.sessions.map((s) => ({ value: s.id, label: formatDateTime(s.starts_at, zone) }))}
              />
            </View>
            <ActionButton label={TICKET_TYPES.add} disabled={!online || editing === "new"} onPress={() => controller.patch({ ticketEditing: "new", notice: null })} />
          </View>
        ) : undefined
      }
    >
      {!session ? <StateBlock title={TICKET_TYPES.noSession} /> : null}
      {session && editing ? <TicketTypeForm key={`${session.id}:${editing}`} page={page} controller={controller} event={event} sessionId={session.id} ticketType={editingType} /> : null}
      {notice?.form === "ticketType" ? <Notice>{notice.text}</Notice> : null}
      {session ? (
        <DataTable data={types} columns={columns} caption={TICKET_TYPES.caption} getRowId={(row) => row.id} selectedRowId={editingType?.id} emptyState={<StateBlock title={TICKET_TYPES.empty} />} />
      ) : null}
    </Panel>
  )
}

function TicketTypeForm({ page, controller, event, sessionId, ticketType }: Props & { event: TicketingEvent; sessionId: string; ticketType: TicketingTicketType | null }) {
  const error = useStore(page, (s) => s.formErrors.ticketType)
  const currencyRemote = useStore(page, (s) => s.currency)
  const currency = ticketType?.price?.currency ?? dataOf(currencyRemote)
  const others = event.ticket_types.filter((t) => t.session_id === sessionId && t.id !== ticketType?.id)
  const sections = event.venue.sections
  const majorPrice = ticketType?.price ? majorText(ticketType.price.amount, ticketType.price.currency) : ""

  const form = useAppForm({
    defaultValues: {
      name: ticketType?.name ?? "",
      kind: (ticketType?.kind ?? "general_admission") as TicketingTicketKind,
      section_id: ticketType?.section_id ?? sections[0]?.id ?? "",
      price: majorPrice,
      admits: String(ticketType?.admits ?? 1),
      allotment: ticketType ? String(ticketType.allotment) : "",
      refund_policy: (ticketType?.refund_policy ?? "restock") as TicketingRefundPolicy,
      upgrades: Object.fromEntries(others.map((t) => [t.id, ticketType?.upgrade_to.includes(t.id) ?? false])) as Record<string, boolean>,
    },
    onSubmit: async ({ value }) => {
      if (!currency) return
      const price = parseMinor(value.price, currency)
      if (price === null) return
      const upgrade_to = others.filter((t) => value.upgrades[t.id]).map((t) => t.id)
      const shared = { name: value.name.trim(), price_minor: price, allotment: Number(value.allotment), refund_policy: value.refund_policy, upgrade_to }
      if (ticketType) await controller.saveTicketType(sessionId, ticketType.id, shared)
      else await controller.saveTicketType(sessionId, null, { ...shared, section_id: value.section_id, kind: value.kind, admits: Number(value.admits) })
    },
  })

  return (
    <FormFrame id="tix-ticket-form" heading={ticketType ? TICKET_TYPES.editHeading(ticketType.name) : TICKET_TYPES.addHeading}>
      <View className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="name" validators={{ onChange: required(TICKET_TYPES.nameRequired) }}>
          {(field) => <field.TextField label={TICKET_TYPES.name} required autoFocus maxLength={120} />}
        </form.AppField>
        {ticketType ? (
          <Text className="txt-compact-small text-ui-fg-subtle">
            {TICKET_KIND[ticketType.kind]} · {sections.find((s) => s.id === ticketType.section_id)?.name ?? ticketType.section_id} · {TICKET_TYPES.admits} {ticketType.admits}
          </Text>
        ) : (
          <>
            <form.AppField name="kind">{(field) => <field.Select label={TICKET_TYPES.kind} options={options(TICKET_KIND)} />}</form.AppField>
            <form.AppField name="section_id" validators={{ onChange: required(TICKET_TYPES.sectionRequired) }}>
              {(field) => <field.Select label={TICKET_TYPES.section} required options={sections.map((s) => ({ value: s.id, label: `${s.name} (${SECTION_KIND[s.kind]})` }))} />}
            </form.AppField>
            <form.AppField name="admits" validators={{ onChange: wholeAbove(1, TICKET_TYPES.wholeNumber) }}>
              {(field) => <field.TextField label={TICKET_TYPES.admits} hint={TICKET_TYPES.admitsHint} inputMode="numeric" required />}
            </form.AppField>
          </>
        )}
        <form.AppField name="price" validators={{ onChange: ({ value }) => (currency && parseMinor(value, currency) !== null ? undefined : TICKET_TYPES.priceInvalid) }}>
          {(field) => (
            <field.TextField
              label={TICKET_TYPES.price}
              hint={currency ? TICKET_TYPES.priceHint(currency) : TICKET_TYPES.priceNoCurrency}
              inputMode="decimal"
              disabled={!currency}
              required
            />
          )}
        </form.AppField>
        <form.AppField name="allotment" validators={{ onChange: wholeAbove(1, TICKET_TYPES.wholeNumber) }}>
          {(field) => <field.TextField label={TICKET_TYPES.allotment} hint={TICKET_TYPES.allotmentHint} inputMode="numeric" required />}
        </form.AppField>
        <form.AppField name="refund_policy">{(field) => <field.Select label={TICKET_TYPES.refunds} options={options(REFUND_POLICY)} />}</form.AppField>
      </View>
      <View role="group" aria-label={TICKET_TYPES.upgrades} className="flex flex-col gap-2">
        <Text className="txt-compact-small-plus text-ui-fg-base">{TICKET_TYPES.upgrades}</Text>
        <Text className="txt-compact-xsmall text-ui-fg-subtle">{others.length ? TICKET_TYPES.upgradesHint : TICKET_TYPES.noOtherTypes}</Text>
        {others.map((other) => (
          <form.AppField key={other.id} name={`upgrades.${other.id}`}>
            {(field) => <field.Checkbox label={other.name} />}
          </form.AppField>
        ))}
      </View>
      <WriteError error={error} />
      <View className="flex flex-wrap gap-2">
        <form.AppForm>
          <form.SubmitButton title={PAGE.save} />
        </form.AppForm>
        <ActionButton label={PAGE.cancel} onPress={() => controller.patch({ ticketEditing: null, formErrors: {} })} />
      </View>
    </FormFrame>
  )
}

// ---------------------------------------------------------------- add-ons

function AddOnsPanel({ page, controller, event }: Props & { event: TicketingEvent }) {
  const variant = useStore(page, (s) => s.addOnVariant)
  const kind = useStore(page, (s) => s.addOnKind)
  const touched = useStore(page, (s) => s.addOnTouched)
  const busy = useStore(page, (s) => s.addOnBusy)
  const error = useStore(page, (s) => s.formErrors.addOn)
  const notice = useStore(page, (s) => s.notice)
  const online = useStore(page, (s) => s.online)

  const columns: ColumnDef<TicketingEvent["add_ons"][number]>[] = [
    { id: "title", header: ADD_ONS.title, accessorFn: (row) => row.title },
    { id: "kind", header: ADD_ONS.kind, accessorFn: (row) => ADD_ON_KIND[row.kind] },
    { id: "price", header: ADD_ONS.price, accessorFn: (row) => row.price?.amount ?? -1, cell: ({ row }) => <Text className="tabular-nums">{moneyOrNone(row.original.price)}</Text> },
    {
      id: "remove",
      header: EVENTS.actions,
      enableSorting: false,
      cell: ({ row }) => (
        <ActionButton
          label={ADD_ONS.remove}
          accessibleName={ADD_ONS.removeName(row.original.title)}
          disabled={!online || busy}
          onPress={() => void controller.removeAddOn(event, row.original.id, ADD_ONS.removed)}
        />
      ),
    },
  ]

  return (
    <Panel id="tix-add-ons" heading={ADD_ONS.heading} description={ADD_ONS.description} busy={busy}>
      <DataTable data={[...event.add_ons]} columns={columns} caption={ADD_ONS.caption} getRowId={(row) => row.id} emptyState={<StateBlock title={ADD_ONS.empty} />} />
      <View className="flex flex-wrap items-end gap-3">
        <Field
          id="tix-add-on-variant"
          label={ADD_ONS.variant}
          hint={ADD_ONS.variantHint}
          value={variant}
          onChange={(value) => controller.patch({ addOnVariant: value })}
          onEnter={() => void controller.addAddOn(event, ADD_ONS.added)}
          error={touched && !variant.trim() ? ADD_ONS.variantRequired : null}
          disabled={!online || busy}
          className="w-full sm:w-80"
        />
        <View className="w-48">
          <SelectField id="tix-add-on-kind" label={ADD_ONS.kind} value={kind} onChange={(value) => controller.patch({ addOnKind: value === "coat_check" || value === "merchandise" || value === "food_and_beverage" ? value : "parking" })} options={options(ADD_ON_KIND)} />
        </View>
        <ActionButton label={ADD_ONS.add} busy={busy} busyLabel={PAGE.saving} disabled={!online} onPress={() => void controller.addAddOn(event, ADD_ONS.added)} />
      </View>
      <WriteError error={error} />
      {notice?.form === "addOn" ? <Notice>{notice.text}</Notice> : null}
    </Panel>
  )
}
