// State for the Events & Ticketing page: the chosen section, every load, the
// box-office sale in progress, the door scanner and the list filters. One
// vanilla Zustand store per mounted page (useInstanceStore); form drafts live
// in TanStack Form. Nothing here prices, totals or decides that a ticket was
// issued: those come from Medusa's answers.
import type { useInstanceStore } from "@acme/ui/use-instance-store"
import { dayKey } from "@acme/ui/calendar-date"

import type {
  TicketingAddOnKind,
  TicketingAdminAvailabilityResponse,
  TicketingAdmissionRefusal,
  TicketingAttendeeListResponse,
  TicketingChannel,
  TicketingCheckoutResponse,
  TicketingCredentialStatus,
  TicketingEvent,
  TicketingEventCreateRequest,
  TicketingEventListResponse,
  TicketingEventStatus,
  TicketingEventUpdateRequest,
  TicketingHold,
  TicketingHoldCreateRequest,
  TicketingPromoter,
  TicketingPromoterCreateRequest,
  TicketingReportGroup,
  TicketingReportResponse,
  TicketingSaleListResponse,
  TicketingSeatMapResponse,
  TicketingSessionCreateRequest,
  TicketingSessionUpdateRequest,
  TicketingTicketTypeCreateRequest,
  TicketingTicketTypeUpdateRequest,
  TicketingVenue,
  TicketingVenueCreateRequest,
  TicketingVenueUpdateRequest,
} from "../../../../../../packages/commerce/ticketing/contract"
import {
  asRequestError,
  loadCardSetup,
  loadDefaultCurrency,
  newKey,
  registerHandoffPath,
  TicketingRequestError,
  type CardSetup,
  type Remote,
  type TicketingClient,
} from "./ticketing-api"
import type { SectionId } from "./ticketing-copy"
import { createPosClient, loadPosLocations } from "../pos/pos-api"

/** The kit's instance store type (apps/medusa does not depend on zustand directly). */
export type StoreApi<S> = ReturnType<typeof useInstanceStore<S>>

export const EVENTS_PAGE = 20
export const SALES_PAGE = 25
export const ATTENDEES_PAGE = 25
/** Events loaded once for the session pickers (box office, admissions, attendees, sales). */
export const CATALOGUE_LIMIT = 100
export const RECENT_SCANS = 20

export type FormKey = "event" | "session" | "ticketType" | "addOn" | "venue" | "promoter"
export type Editing = null | "new" | string

export interface ScanRecord {
  id: string
  at: string
  tail: string
  outcome: "admitted" | "refused" | "failed"
  admits: number
  reason: TicketingAdmissionRefusal | null
  message: string
  admittedAt: string | null
}

export interface SdkState {
  status: "idle" | "loading" | "ready" | "error"
  message: string | null
}

export interface SalesFilter {
  session_id: string
  channel: "" | TicketingChannel
  staff_user_id: string
  promoter_id: string
}

export interface TicketingPageState {
  section: SectionId
  online: boolean
  /** Set by any answer with business_not_assigned. */
  noBusiness: boolean
  /** Ticks once a second while a hold is held, for the countdown. */
  now: number
  currency: Remote<string>
  /** Events for the pickers, loaded once with CATALOGUE_LIMIT. */
  catalogue: Remote<TicketingEventListResponse>
  formErrors: Partial<Record<FormKey, TicketingRequestError>>
  /** One-line success under the panel the last write changed. */
  notice: { form: FormKey; text: string } | null

  // events
  eventStatus: "" | TicketingEventStatus
  eventOffset: number
  eventList: Remote<TicketingEventListResponse>
  eventId: string | null
  eventDetail: Remote<TicketingEvent>
  eventEditing: Editing
  sessionEditing: Editing
  ticketSessionId: string
  ticketEditing: Editing
  scheduleDay: string
  addOnVariant: string
  addOnKind: TicketingAddOnKind
  addOnTouched: boolean
  addOnBusy: boolean

  // venues
  venues: Remote<TicketingVenue[]>
  venueEditing: Editing

  // sales
  salesFilter: SalesFilter
  salesStaffDraft: string
  salesOffset: number
  sales: Remote<TicketingSaleListResponse>

  // promoters
  promoters: Remote<TicketingPromoter[]>
  promoterEditing: Editing
  promoterRemoving: string | null
  promoterBusy: boolean
  promoterError: TicketingRequestError | null

  // box office
  boxEventId: string
  boxSessionId: string
  quantities: Readonly<Record<string, number>>
  /** seat id → ticket type id */
  seatPicks: Readonly<Record<string, string>>
  /** section id → the ticket type a picked seat counts toward */
  sectionType: Readonly<Record<string, string>>
  addOnQuantities: Readonly<Record<string, number>>
  buyerEmail: string
  promoterId: string
  boxTouched: boolean
  availability: Remote<TicketingAdminAvailabilityResponse>
  seats: Remote<TicketingSeatMapResponse>
  holding: boolean
  holdError: TicketingRequestError | null
  /** Set when the register hand-off found no mapped Square location. */
  registerMissing: boolean
  hold: TicketingHold | null
  holdKind: "sale" | "upgrade"
  releasing: boolean
  releasedNotice: boolean
  charging: boolean
  chargeKey: string | null
  chargeError: TicketingRequestError | null
  tokenError: string | null
  issued: TicketingCheckoutResponse | null
  cardSetup: { status: "idle" | "loading" | "ready" | "failed"; setup: CardSetup | null; message: string | null }
  sdk: SdkState
  sdkAttempt: number
  copiedIndex: number | null

  // admissions
  admissionSessionId: string
  scanText: string
  scanBusy: boolean
  scanQueue: number
  lastScan: ScanRecord | null
  recentScans: ScanRecord[]

  // attendees
  attSessionId: string
  attQueryDraft: string
  attQuery: string
  attStatus: "" | TicketingCredentialStatus
  attOffset: number
  attendees: Remote<TicketingAttendeeListResponse>
  attSelected: string[]
  refundOpen: boolean
  refundReason: string
  refundTouched: boolean
  refundBusy: boolean
  refundError: TicketingRequestError | null
  refundDone: string | null
  upgradeFor: string | null
  upgradeTarget: string
  upgradeBusy: boolean
  upgradeError: TicketingRequestError | null

  // reports
  reportGroup: TicketingReportGroup
  reportFrom: string
  reportTo: string
  report: Remote<TicketingReportResponse>
}

function firstOfMonth(): string {
  const date = new Date()
  date.setDate(1)
  return dayKey(date)
}

export function initialTicketingState(): TicketingPageState {
  return {
    section: "events",
    online: typeof navigator === "undefined" ? true : navigator.onLine,
    noBusiness: false,
    now: Date.now(),
    currency: { status: "idle" },
    catalogue: { status: "idle" },
    formErrors: {},
    notice: null,

    eventStatus: "",
    eventOffset: 0,
    eventList: { status: "idle" },
    eventId: null,
    eventDetail: { status: "idle" },
    eventEditing: null,
    sessionEditing: null,
    ticketSessionId: "",
    ticketEditing: null,
    scheduleDay: dayKey(new Date()),
    addOnVariant: "",
    addOnKind: "parking",
    addOnTouched: false,
    addOnBusy: false,

    venues: { status: "idle" },
    venueEditing: null,

    salesFilter: { session_id: "", channel: "", staff_user_id: "", promoter_id: "" },
    salesStaffDraft: "",
    salesOffset: 0,
    sales: { status: "idle" },

    promoters: { status: "idle" },
    promoterEditing: null,
    promoterRemoving: null,
    promoterBusy: false,
    promoterError: null,

    boxEventId: "",
    boxSessionId: "",
    quantities: {},
    seatPicks: {},
    sectionType: {},
    addOnQuantities: {},
    buyerEmail: "",
    promoterId: "",
    boxTouched: false,
    availability: { status: "idle" },
    seats: { status: "idle" },
    holding: false,
    holdError: null,
    registerMissing: false,
    hold: null,
    holdKind: "sale",
    releasing: false,
    releasedNotice: false,
    charging: false,
    chargeKey: null,
    chargeError: null,
    tokenError: null,
    issued: null,
    cardSetup: { status: "idle", setup: null, message: null },
    sdk: { status: "idle", message: null },
    sdkAttempt: 0,
    copiedIndex: null,

    admissionSessionId: "",
    scanText: "",
    scanBusy: false,
    scanQueue: 0,
    lastScan: null,
    recentScans: [],

    attSessionId: "",
    attQueryDraft: "",
    attQuery: "",
    attStatus: "",
    attOffset: 0,
    attendees: { status: "idle" },
    attSelected: [],
    refundOpen: false,
    refundReason: "",
    refundTouched: false,
    refundBusy: false,
    refundError: null,
    refundDone: null,
    upgradeFor: null,
    upgradeTarget: "",
    upgradeBusy: false,
    upgradeError: null,

    reportGroup: "event",
    reportFrom: firstOfMonth(),
    reportTo: dayKey(new Date()),
    report: { status: "idle" },
  }
}

const previousOf = <T>(remote: Remote<T>): T | null =>
  remote.status === "ready" ? remote.data : remote.status === "idle" ? null : remote.previous

/** Reasons after which the same idempotency key is safe to send again: nothing was decided. */
const RETRY_SAME_KEY: ReadonlySet<string> = new Set(["network", "square_unavailable", "payment_unverified", "unknown"])

/** Fields that reset when a sale finishes or the session changes. */
const saleFields = (): Pick<
  TicketingPageState,
  | "quantities" | "seatPicks" | "sectionType" | "addOnQuantities" | "buyerEmail" | "promoterId" | "boxTouched" | "holdError" | "registerMissing" | "hold" | "holdKind"
  | "releasedNotice" | "chargeKey" | "chargeError" | "tokenError" | "issued" | "copiedIndex"
> => ({
  quantities: {},
  seatPicks: {},
  sectionType: {},
  addOnQuantities: {},
  buyerEmail: "",
  promoterId: "",
  boxTouched: false,
  holdError: null,
  registerMissing: false,
  hold: null,
  holdKind: "sale",
  releasedNotice: false,
  chargeKey: null,
  chargeError: null,
  tokenError: null,
  issued: null,
  copiedIndex: null,
})

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The events of the picker catalogue, or none. */
// One shared empty list: a selector that returned a new [] on every call
// would make useStore see a change each render and loop.
const NO_EVENTS: TicketingEvent[] = []
export const catalogueEvents = (state: TicketingPageState): TicketingEvent[] => previousOf(state.catalogue)?.events ?? NO_EVENTS

export function findEventOfSession(events: readonly TicketingEvent[], sessionId: string): TicketingEvent | undefined {
  return events.find((event) => event.sessions.some((session) => session.id === sessionId))
}

/** The hold request for the current box-office choices, or null when nothing is chosen. */
export function holdRequest(state: TicketingPageState, event: TicketingEvent | undefined): TicketingHoldCreateRequest | null {
  if (!event || !state.boxSessionId) return null
  const reserved = new Set(event.venue.sections.filter((s) => s.kind === "reserved").map((s) => s.id))
  const tickets = event.ticket_types
    .filter((type) => type.session_id === state.boxSessionId)
    .flatMap((type) => {
      if (reserved.has(type.section_id)) {
        const seatIds = Object.entries(state.seatPicks).filter(([, typeId]) => typeId === type.id).map(([seatId]) => seatId)
        return seatIds.length ? [{ ticket_type_id: type.id, quantity: seatIds.length, seat_ids: seatIds }] : []
      }
      const quantity = state.quantities[type.id] ?? 0
      return quantity > 0 ? [{ ticket_type_id: type.id, quantity }] : []
    })
  if (tickets.length === 0) return null
  const addOns = Object.entries(state.addOnQuantities)
    .filter(([, quantity]) => quantity > 0)
    .map(([variant_id, quantity]) => ({ variant_id, quantity }))
  const email = state.buyerEmail.trim()
  return {
    session_id: state.boxSessionId,
    tickets,
    ...(addOns.length ? { add_ons: addOns } : {}),
    ...(email ? { email } : {}),
    ...(state.promoterId ? { promoter_id: state.promoterId } : {}),
  }
}

export function ticketingController(page: StoreApi<TicketingPageState>, client: TicketingClient) {
  const set = page.setState
  const get = page.getState

  const fail = (error: unknown): TicketingRequestError => {
    const failure = asRequestError(error)
    if (failure.code === "business_not_assigned") set({ noBusiness: true })
    return failure
  }

  /** Runs one read into a Remote field: loading keeps the previous data, a failure keeps it too. */
  async function load<T>(read: (s: TicketingPageState) => Remote<T>, write: (remote: Remote<T>) => Partial<TicketingPageState>, run: () => Promise<T>): Promise<T | null> {
    const previous = previousOf(read(get()))
    set(write({ status: "loading", previous }))
    try {
      const data = await run()
      set(write({ status: "ready", data }))
      return data
    } catch (error) {
      set(write({ status: "failed", error: fail(error), previous }))
      return null
    }
  }

  /** A catalogue write from a form: clears the form's error, records a failure, returns the answer or null. */
  async function write<T>(form: FormKey, run: () => Promise<T>, notice: string): Promise<T | null> {
    if (!get().online) {
      set((s) => ({ formErrors: { ...s.formErrors, [form]: new TicketingRequestError("network", 0, "Offline.") } }))
      return null
    }
    set((s) => ({ formErrors: { ...s.formErrors, [form]: undefined }, notice: null }))
    try {
      const result = await run()
      set({ notice: { form, text: notice } })
      return result
    } catch (error) {
      const failure = fail(error)
      set((s) => ({ formErrors: { ...s.formErrors, [form]: failure } }))
      return null
    }
  }

  /** Replaces the open event everywhere it is shown. */
  function showEvent(event: TicketingEvent) {
    set((s) => {
      const list = previousOf(s.eventList)
      const catalogue = previousOf(s.catalogue)
      const replace = (rows: TicketingEvent[]) => rows.map((row) => (row.id === event.id ? event : row))
      return {
        eventDetail: { status: "ready", data: event },
        ...(list ? { eventList: { status: "ready" as const, data: { ...list, events: replace(list.events) } } } : {}),
        ...(catalogue ? { catalogue: { status: "ready" as const, data: { ...catalogue, events: replace(catalogue.events) } } } : {}),
      }
    })
  }

  const controller = {
    setOnline: (online: boolean) => set({ online }),
    tick: () => set({ now: Date.now() }),
    patch: (fields: Partial<TicketingPageState>) => set(fields),

    selectSection(section: SectionId) {
      set({ section, notice: null })
      void controller.loadSection(section)
    },

    async loadSection(section: SectionId) {
      const s = get()
      if (section === "events") {
        if (s.eventList.status === "idle") void controller.loadEvents(0)
        if (s.venues.status === "idle") void controller.loadVenues()
        if (s.currency.status === "idle") void controller.loadCurrency()
      }
      if (section === "venues" && s.venues.status === "idle") void controller.loadVenues()
      if (section === "sales") {
        if (s.sales.status === "idle") void controller.loadSales(0)
        if (s.promoters.status === "idle") void controller.loadPromoters()
        if (s.catalogue.status === "idle") void controller.loadCatalogue()
      }
      if (section === "box_office") {
        if (s.catalogue.status === "idle") void controller.loadCatalogue()
        if (s.promoters.status === "idle") void controller.loadPromoters()
        if (s.cardSetup.status === "idle") void controller.loadCardSetup()
      }
      if ((section === "admissions" || section === "attendees") && s.catalogue.status === "idle") void controller.loadCatalogue()
      if (section === "attendees" && s.currency.status === "idle") void controller.loadCurrency()
      if (section === "promoters" && s.promoters.status === "idle") void controller.loadPromoters()
      if (section === "reports") {
        if (s.report.status === "idle") void controller.loadReport()
        if (s.currency.status === "idle") void controller.loadCurrency()
      }
    },

    async loadCurrency() {
      await load((s) => s.currency, (currency) => ({ currency }), loadDefaultCurrency)
    },

    async loadCatalogue() {
      await load((s) => s.catalogue, (catalogue) => ({ catalogue }), () => client.events({ limit: CATALOGUE_LIMIT, offset: 0 }))
    },

    // ---------------------------------------------------------------- events

    async loadEvents(offset: number) {
      set({ eventOffset: offset })
      const status = get().eventStatus || undefined
      await load((s) => s.eventList, (eventList) => ({ eventList }), () => client.events({ status, limit: EVENTS_PAGE, offset }))
    },

    setEventStatus(status: "" | TicketingEventStatus) {
      set({ eventStatus: status })
      void controller.loadEvents(0)
    },

    async openEvent(eventId: string) {
      set({ eventId, eventEditing: null, sessionEditing: null, ticketEditing: null, notice: null, formErrors: {}, addOnVariant: "", addOnTouched: false, eventDetail: { status: "idle" } })
      const event = await load((s) => s.eventDetail, (eventDetail) => ({ eventDetail }), async () => (await client.event(eventId)).event)
      if (!event || get().eventId !== eventId) return
      const today = dayKey(new Date())
      const zone = event.venue.time_zone
      const days = event.sessions.map((session) => zonedDay(session.starts_at, zone)).sort()
      const first = event.sessions[0]
      set({ scheduleDay: days.find((day) => day >= today) ?? days.at(-1) ?? today, ticketSessionId: first?.id ?? "" })
    },

    closeEvent: () => set({ eventId: null, eventDetail: { status: "idle" }, eventEditing: null, sessionEditing: null, ticketEditing: null, notice: null, formErrors: {} }),

    async reloadEvent() {
      const id = get().eventId
      if (id) await load((s) => s.eventDetail, (eventDetail) => ({ eventDetail }), async () => (await client.event(id)).event)
    },

    async createEvent(body: TicketingEventCreateRequest): Promise<boolean> {
      const reply = await write("event", () => client.createEvent(body), `${body.title} created.`)
      if (!reply) return false
      set({ eventEditing: null, catalogue: { status: "idle" } })
      void controller.loadEvents(0)
      await controller.openEvent(reply.event.id)
      return true
    },

    async updateEvent(eventId: string, body: TicketingEventUpdateRequest, notice: string, form: FormKey = "event"): Promise<boolean> {
      const reply = await write(form, () => client.updateEvent(eventId, body), notice)
      if (!reply) return false
      showEvent(reply.event)
      set({ eventEditing: null })
      return true
    },

    async saveSession(eventId: string, sessionId: string | null, body: TicketingSessionCreateRequest | TicketingSessionUpdateRequest): Promise<boolean> {
      const reply = await write(
        "session",
        () => (sessionId ? client.updateSession(sessionId, body) : client.createSession(eventId, body as TicketingSessionCreateRequest)),
        "Session saved.",
      )
      if (!reply) return false
      set({ sessionEditing: null, catalogue: { status: "idle" } })
      if (!sessionId) set({ ticketSessionId: reply.session.id })
      await controller.reloadEvent()
      return true
    },

    async saveTicketType(sessionId: string, ticketTypeId: string | null, body: TicketingTicketTypeCreateRequest | TicketingTicketTypeUpdateRequest): Promise<boolean> {
      const reply = await write(
        "ticketType",
        () => (ticketTypeId ? client.updateTicketType(ticketTypeId, body) : client.createTicketType(sessionId, body as TicketingTicketTypeCreateRequest)),
        "Ticket type saved.",
      )
      if (!reply) return false
      set({ ticketEditing: null, catalogue: { status: "idle" } })
      await controller.reloadEvent()
      return true
    },

    async addAddOn(event: TicketingEvent, notice: string) {
      const variant = get().addOnVariant.trim()
      set({ addOnTouched: true })
      if (!variant || get().addOnBusy) return
      set({ addOnBusy: true })
      const add_ons = [...event.add_ons.map((a) => ({ variant_id: a.variant_id, kind: a.kind })), { variant_id: variant, kind: get().addOnKind }]
      const ok = await controller.updateEvent(event.id, { add_ons }, notice, "addOn")
      set({ addOnBusy: false, ...(ok ? { addOnVariant: "", addOnTouched: false } : {}) })
    },

    async removeAddOn(event: TicketingEvent, addOnId: string, notice: string) {
      if (get().addOnBusy) return
      set({ addOnBusy: true })
      const add_ons = event.add_ons.filter((a) => a.id !== addOnId).map((a) => ({ variant_id: a.variant_id, kind: a.kind }))
      await controller.updateEvent(event.id, { add_ons }, notice, "addOn")
      set({ addOnBusy: false })
    },

    // ---------------------------------------------------------------- venues

    async loadVenues() {
      await load((s) => s.venues, (venues) => ({ venues }), async () => (await client.venues()).venues)
    },

    async saveVenue(venueId: string | null, body: TicketingVenueCreateRequest | TicketingVenueUpdateRequest): Promise<boolean> {
      const reply = await write(
        "venue",
        () => (venueId ? client.updateVenue(venueId, body) : client.createVenue(body as TicketingVenueCreateRequest)),
        "Venue saved.",
      )
      if (!reply) return false
      set((s) => {
        const rows = previousOf(s.venues) ?? []
        const next = rows.some((row) => row.id === reply.venue.id) ? rows.map((row) => (row.id === reply.venue.id ? reply.venue : row)) : [...rows, reply.venue]
        return { venues: { status: "ready", data: next }, venueEditing: null }
      })
      return true
    },

    // ---------------------------------------------------------------- sales

    async loadSales(offset: number) {
      set({ salesOffset: offset })
      const f = get().salesFilter
      await load(
        (s) => s.sales,
        (sales) => ({ sales }),
        () =>
          client.sales({
            session_id: f.session_id || undefined,
            channel: f.channel || undefined,
            staff_user_id: f.staff_user_id || undefined,
            promoter_id: f.promoter_id || undefined,
            limit: SALES_PAGE,
            offset,
          }),
      )
    },

    setSalesFilter(filter: Partial<SalesFilter>) {
      set((s) => ({ salesFilter: { ...s.salesFilter, ...filter } }))
      void controller.loadSales(0)
    },

    clearSalesFilter() {
      set({ salesFilter: { session_id: "", channel: "", staff_user_id: "", promoter_id: "" }, salesStaffDraft: "" })
      void controller.loadSales(0)
    },

    // ---------------------------------------------------------------- promoters

    async loadPromoters() {
      await load((s) => s.promoters, (promoters) => ({ promoters }), async () => (await client.promoters()).promoters)
    },

    async savePromoter(promoterId: string | null, body: TicketingPromoterCreateRequest): Promise<boolean> {
      const reply = await write("promoter", () => (promoterId ? client.updatePromoter(promoterId, body) : client.createPromoter(body)), "Promoter saved.")
      if (!reply) return false
      set((s) => {
        const rows = previousOf(s.promoters) ?? []
        const next = rows.some((row) => row.id === reply.promoter.id) ? rows.map((row) => (row.id === reply.promoter.id ? reply.promoter : row)) : [...rows, reply.promoter]
        return { promoters: { status: "ready", data: next }, promoterEditing: null }
      })
      return true
    },

    async removePromoter(promoter: TicketingPromoter, notice: string) {
      if (!get().online || get().promoterBusy) return
      set({ promoterBusy: true, promoterError: null, notice: null })
      try {
        await client.deletePromoter(promoter.id)
        set((s) => ({
          promoterBusy: false,
          promoterRemoving: null,
          promoters: { status: "ready", data: (previousOf(s.promoters) ?? []).filter((row) => row.id !== promoter.id) },
          notice: { form: "promoter", text: notice },
        }))
      } catch (error) {
        set({ promoterBusy: false, promoterError: fail(error) })
      }
    },

    // ---------------------------------------------------------------- box office

    async loadCardSetup() {
      set({ cardSetup: { status: "loading", setup: null, message: null } })
      try {
        set({ cardSetup: { status: "ready", setup: await loadCardSetup(), message: null } })
      } catch (error) {
        set({ cardSetup: { status: "failed", setup: null, message: error instanceof Error ? error.message : null } })
      }
    },

    selectBoxEvent(eventId: string) {
      set({ boxEventId: eventId, boxSessionId: "", availability: { status: "idle" }, seats: { status: "idle" }, ...saleFields() })
    },

    async selectBoxSession(sessionId: string) {
      set({ boxSessionId: sessionId, ...saleFields(), availability: { status: "idle" }, seats: { status: "idle" } })
      if (sessionId) await controller.refreshAvailability()
    },

    async refreshAvailability() {
      const sessionId = get().boxSessionId
      if (!sessionId) return
      await Promise.all([
        load((s) => s.availability, (availability) => ({ availability }), () => client.availability(sessionId)),
        load((s) => s.seats, (seats) => ({ seats }), () => client.seats(sessionId)),
      ])
    },

    setQuantity(ticketTypeId: string, quantity: number) {
      set((s) => ({ quantities: { ...s.quantities, [ticketTypeId]: Math.max(0, quantity) }, holdError: null }))
    },

    setAddOnQuantity(variantId: string, quantity: number) {
      set((s) => ({ addOnQuantities: { ...s.addOnQuantities, [variantId]: Math.max(0, quantity) }, holdError: null }))
    },

    toggleSeat(seatId: string, ticketTypeId: string | undefined) {
      set((s) => {
        const picks = { ...s.seatPicks }
        if (picks[seatId]) delete picks[seatId]
        else if (ticketTypeId) picks[seatId] = ticketTypeId
        return { seatPicks: picks, holdError: null }
      })
    },

    setSectionType(sectionId: string, ticketTypeId: string) {
      set((s) => ({ sectionType: { ...s.sectionType, [sectionId]: ticketTypeId } }))
    },

    async placeHold(event: TicketingEvent | undefined) {
      const state = get()
      set({ boxTouched: true })
      const body = holdRequest(state, event)
      const email = state.buyerEmail.trim()
      if (!body || (email && !EMAIL.test(email)) || state.holding || !state.online) return
      set({ holding: true, holdError: null, releasedNotice: false })
      try {
        const reply = await client.createHold(body)
        set({ holding: false, hold: reply.hold, holdKind: "sale", chargeKey: null, chargeError: null, now: Date.now() })
      } catch (error) {
        const failure = fail(error)
        set({ holding: false, holdError: failure })
        if (failure.code === "seat_taken" || failure.code === "sold_out") {
          set({ seatPicks: {} })
          void controller.refreshAvailability()
        }
      }
    },

    /**
     * Holds the tickets in a fresh register cart (the hold's cart_id) and opens
     * the register on that cart, where the POS checkout pays for everything.
     */
    async sellAtRegister(event: TicketingEvent | undefined) {
      const state = get()
      set({ boxTouched: true })
      const body = holdRequest(state, event)
      const email = state.buyerEmail.trim()
      if (!body || (email && !EMAIL.test(email)) || state.holding || !state.online) return
      set({ holding: true, holdError: null, registerMissing: false, releasedNotice: false })
      try {
        const [location] = await loadPosLocations()
        if (!location) {
          set({ holding: false, registerMissing: true })
          return
        }
        const { cart } = await createPosClient().createCart({ square_location_id: location.square_location_id })
        await client.createHold({ ...body, cart_id: cart.id })
        window.location.assign(registerHandoffPath(location.square_location_id, cart.id))
      } catch (error) {
        const failure = fail(error)
        set({ holding: false, holdError: failure })
        if (failure.code === "seat_taken" || failure.code === "sold_out") {
          set({ seatPicks: {} })
          void controller.refreshAvailability()
        }
      }
    },

    async releaseHold() {
      const hold = get().hold
      if (!hold || get().releasing) return
      set({ releasing: true, chargeError: null })
      try {
        await client.releaseHold(hold.id)
        set({ releasing: false, ...saleFields(), releasedNotice: true })
        void controller.refreshAvailability()
      } catch (error) {
        set({ releasing: false, chargeError: fail(error) })
      }
    },

    async checkHold() {
      const hold = get().hold
      if (!hold) return
      try {
        const reply = await client.hold(hold.id)
        set({ hold: reply.hold, chargeError: null })
      } catch (error) {
        set({ chargeError: fail(error) })
      }
    },

    /** Charges the hold with a Square source id. Tickets come only from the answer. */
    async charge(sourceId: string) {
      const state = get()
      const hold = state.hold
      if (!hold || state.charging || !state.online) return
      const key = state.chargeKey ?? newKey()
      const email = state.buyerEmail.trim()
      set({ charging: true, chargeError: null, tokenError: null, chargeKey: key })
      try {
        const reply = await client.checkout(hold.id, { source_id: sourceId, idempotency_key: key, ...(email ? { email } : {}) })
        set({ charging: false, issued: reply, hold: reply.hold, chargeKey: null })
        void controller.refreshAvailability()
      } catch (error) {
        const failure = fail(error)
        // A declined card needs a new card token and so a new attempt; an unanswered one keeps its key.
        set({ charging: false, chargeError: failure, chargeKey: RETRY_SAME_KEY.has(failure.code) ? key : null })
        if (failure.code === "hold_expired" || failure.code === "hold_lapsed_refunded") void controller.refreshAvailability()
      }
    },

    newSale() {
      set({ ...saleFields() })
      void controller.refreshAvailability()
    },

    // ---------------------------------------------------------------- admissions

    /** Sends one scan; codes that arrive while one is in flight wait their turn. */
    async scan(payload: string) {
      const code = payload.trim()
      if (!code) return
      queue.push(code)
      set({ scanText: "", scanQueue: queue.length - (get().scanBusy ? 1 : 0) })
      if (get().scanBusy) return
      while (queue.length) {
        const next = queue[0] ?? ""
        set({ scanBusy: true, scanQueue: queue.length - 1 })
        const record = await admitOne(next)
        queue.shift()
        set((s) => ({ lastScan: record, recentScans: [record, ...s.recentScans].slice(0, RECENT_SCANS) }))
        // A failed request keeps its code in the field so it can be sent again.
        if (record.outcome === "failed" && queue.length === 0 && !get().scanText) set({ scanText: next })
      }
      set({ scanBusy: false, scanQueue: 0 })
    },

    // ---------------------------------------------------------------- attendees

    async loadAttendees(offset: number) {
      const s = get()
      if (!s.attSessionId) return
      set({ attOffset: offset, attSelected: [], refundOpen: false, refundDone: null, upgradeFor: null })
      await load(
        (state) => state.attendees,
        (attendees) => ({ attendees }),
        () => client.attendees(s.attSessionId, { q: s.attQuery || undefined, status: s.attStatus || undefined, limit: ATTENDEES_PAGE, offset }),
      )
    },

    selectAttendeeSession(sessionId: string) {
      set({ attSessionId: sessionId, attendees: { status: "idle" }, attSelected: [], refundOpen: false, refundDone: null, upgradeFor: null })
      if (sessionId) void controller.loadAttendees(0)
    },

    searchAttendees() {
      set((s) => ({ attQuery: s.attQueryDraft.trim() }))
      void controller.loadAttendees(0)
    },

    setAttendeeStatus(status: "" | TicketingCredentialStatus) {
      set({ attStatus: status })
      void controller.loadAttendees(0)
    },

    openRefund(credentialIds: string[]) {
      set({ attSelected: credentialIds, refundOpen: true, refundReason: "", refundTouched: false, refundError: null, refundDone: null, upgradeFor: null })
    },

    async refund(credentialIds: string[], currency: string, format: (amount: number, currency: string, count: number) => string) {
      const state = get()
      const reason = state.refundReason.trim()
      set({ refundTouched: true })
      if (!reason || state.refundBusy || !state.online || credentialIds.length === 0) return
      set({ refundBusy: true, refundError: null })
      try {
        const reply = await client.refund({ credential_ids: credentialIds, reason: reason.slice(0, 192) })
        set({ refundBusy: false, refundOpen: false, refundReason: "", refundTouched: false, refundDone: format(reply.refund.amount_minor, currency, reply.refund.credential_ids.length) })
        const done = get().refundDone
        await controller.loadAttendees(get().attOffset)
        set({ refundDone: done })
      } catch (error) {
        set({ refundBusy: false, refundError: fail(error) })
      }
    },

    openUpgrade(credentialId: string, firstTarget: string) {
      set({ upgradeFor: credentialId, upgradeTarget: firstTarget, upgradeError: null, refundOpen: false, refundDone: null })
    },

    /** Holds the upgrade and moves to the box office to take the difference. */
    async holdUpgrade(email: string | null) {
      const state = get()
      if (!state.upgradeFor || !state.upgradeTarget || state.upgradeBusy || !state.online) return
      set({ upgradeBusy: true, upgradeError: null })
      try {
        const reply = await client.upgrade({ credential_id: state.upgradeFor, ticket_type_id: state.upgradeTarget, ...(email ? { email } : {}) })
        const event = findEventOfSession(catalogueEvents(get()), reply.hold.session_id)
        set({
          upgradeBusy: false,
          upgradeFor: null,
          ...saleFields(),
          boxEventId: event?.id ?? "",
          boxSessionId: reply.hold.session_id,
          hold: reply.hold,
          holdKind: "upgrade",
          buyerEmail: email ?? "",
          now: Date.now(),
          section: "box_office",
        })
        void controller.loadSection("box_office")
        void controller.refreshAvailability()
      } catch (error) {
        set({ upgradeBusy: false, upgradeError: fail(error) })
      }
    },

    // ---------------------------------------------------------------- reports

    async loadReport() {
      const s = get()
      if (s.reportFrom && s.reportTo && s.reportFrom > s.reportTo) return
      // `to` is inclusive for the merchant: send the start of the next day.
      const to = s.reportTo ? nextDay(s.reportTo) : undefined
      await load((state) => state.report, (report) => ({ report }), () => client.reports({ group_by: s.reportGroup, from: s.reportFrom || undefined, to }))
    },
  }

  const queue: string[] = []

  async function admitOne(payload: string): Promise<ScanRecord> {
    const sessionId = get().admissionSessionId
    const base = { id: newKey(), at: new Date().toISOString(), tail: payload.slice(-6) }
    try {
      const reply = await client.admit({ payload, ...(sessionId ? { session_id: sessionId } : {}) })
      if (reply.admitted) return { ...base, outcome: "admitted", admits: reply.admits, reason: null, message: "", admittedAt: null }
      return { ...base, outcome: "refused", admits: 0, reason: reply.reason, message: reply.message, admittedAt: reply.admitted_at }
    } catch (error) {
      const failure = fail(error)
      return { ...base, outcome: "failed", admits: 0, reason: null, message: failure.message, admittedAt: null }
    }
  }

  return controller
}

export type TicketingController = ReturnType<typeof ticketingController>

// ---------------------------------------------------------------- time helpers

function zonedParts(iso: string, timeZone: string): { day: string; minute: number } {
  const date = new Date(iso)
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "00"
  return { day: `${value("year")}-${value("month")}-${value("day")}`, minute: Number(value("hour")) * 60 + Number(value("minute")) }
}

/** The civil day an instant falls on in a time zone, as YYYY-MM-DD. */
export const zonedDay = (iso: string, timeZone: string): string => zonedParts(iso, timeZone).day

/** Minutes after midnight in a time zone, and the day they belong to. */
export const zonedMinute = (iso: string, timeZone: string): { day: string; minute: number } => zonedParts(iso, timeZone)

function nextDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number)
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + 1))
  return date.toISOString().slice(0, 10)
}
