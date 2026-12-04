// Every string the Events & Ticketing page shows, listed in
// docs/design/square/events-ticketing/copy.md. Sentence case, plain verbs.
// Money goes through formatMoney from the shared POS copy, so both pages
// print amounts the same way.
import type {
  MoneyMinor,
  TicketingAddOnKind,
  TicketingAdmissionRefusal,
  TicketingChannel,
  TicketingCredentialStatus,
  TicketingEventKind,
  TicketingEventStatus,
  TicketingHoldStatus,
  TicketingRefundPolicy,
  TicketingReportGroup,
  TicketingSeatState,
  TicketingSectionKind,
  TicketingSessionStatus,
  TicketingTicketKind,
} from "../../../../../../packages/commerce/ticketing/contract"
import type { TicketingClientErrorCode } from "../../../../../../packages/commerce/ticketing/client"
import { formatMoney } from "../../../../../../packages/commerce/square-pos/copy"

export type SectionId = "events" | "venues" | "sales" | "box_office" | "admissions" | "attendees" | "promoters" | "reports"

export const SECTIONS: readonly { value: SectionId; label: string }[] = [
  { value: "events", label: "Events" },
  { value: "venues", label: "Venues" },
  { value: "sales", label: "Sales" },
  { value: "box_office", label: "Box office" },
  { value: "admissions", label: "Admissions" },
  { value: "attendees", label: "Attendees" },
  { value: "promoters", label: "Promoters" },
  { value: "reports", label: "Reports" },
]

export const PAGE = {
  title: "Events & Ticketing",
  intro: "Plan showroom events, sell tickets at the box office and scan them at the door. Medusa counts every place; Square takes box-office cards.",
  sectionsName: "Events & Ticketing sections",
  sectionLabel: "Section",
  retry: "Try again",
  reload: "Reload",
  loading: "Loading…",
  save: "Save",
  saving: "Saving…",
  cancel: "Cancel",
  previous: "Previous",
  next: "Next",
  range: (from: number, to: number, count: number) => `${from}–${to} of ${count}`,
  none: "–",
  offlineTitle: "You are offline",
  offlineBody: "Changes are paused until the connection returns. What you see is the last answer from Medusa.",
  noBusinessTitle: "Your account is not assigned to a business",
  noBusinessBody: "Ticketing shows a business's own events only. Ask the owner to set business_id on your Medusa user.",
} as const

export const UNAVAILABLE = {
  title: (what: string) => `${what} is not available on this server yet`,
  body: "This Medusa build does not serve the route yet. Update the server, then reload this page.",
  developer: (route: string) => `For your developer: ${route} answered 404.`,
} as const

/** Copy for a failed call, by the client's code. Domain codes follow contract.ts. */
const ERROR_COPY: Readonly<Record<TicketingClientErrorCode, string>> = {
  business_not_assigned: PAGE.noBusinessBody,
  sold_out: "Not enough places left for this selection. Lower the quantity or pick another ticket type.",
  seat_taken: "A chosen seat was just held or sold. The seat map is reloaded; pick another seat.",
  sales_closed: "Sales for this session are closed.",
  hold_expired: "The hold ran out before the card was charged. Nothing was charged. Hold the tickets again.",
  hold_lapsed_refunded: "The hold ran out during payment and the places sold. The payment was refunded.",
  payment_declined: "Square declined the card. The places stay held until the timer runs out; try another card.",
  payment_unverified: "Square has not completed the payment. No tickets were issued.",
  square_not_connected: "No Square payment service is connected for this business. Connect Square in Integrations first.",
  square_unavailable: "Square did not answer. Try again; the card will not be charged twice.",
  refund_rejected: "Square refused the refund. The tickets still admit.",
  not_refundable: "These tickets cannot be refunded under their ticket type's refund policy.",
  ticket_used: "A ticket that was used to enter cannot be refunded or upgraded.",
  ticket_inactive: "This ticket was refunded or replaced.",
  upgrade_not_allowed: "This ticket type cannot be upgraded to that one.",
  promoter_unknown: "That promoter is not one of this business's promoters.",
  route_missing: "This Medusa build does not serve this route yet.",
  network: "Medusa did not answer. Check the connection and try again.",
  unauthorized: "Your admin session ended. Sign in again.",
  forbidden: "Your account cannot do this.",
  not_found: "Medusa could not find it for your business. It may have been removed.",
  invalid_input: "Medusa did not accept these details.",
  not_allowed: "Medusa did not allow this.",
  unknown: "Something went wrong in Medusa. Try again.",
}

export const errorMessage = (code: TicketingClientErrorCode): string => ERROR_COPY[code]

/** Reasons where the server's own message says more than our line (which field, which limit). */
export const SHOW_SERVER_MESSAGE: ReadonlySet<TicketingClientErrorCode> = new Set(["invalid_input", "not_allowed", "not_found", "unknown", "forbidden"])

export const EVENT_KIND: Readonly<Record<TicketingEventKind, string>> = {
  collection_launch: "Collection launch",
  exhibition: "Exhibition",
  private_showcase: "Private showcase",
  vip_evening: "VIP evening",
  workshop: "Workshop",
}

export const EVENT_STATUS: Readonly<Record<TicketingEventStatus, string>> = { draft: "Draft", on_sale: "On sale", closed: "Closed" }
export const SESSION_STATUS: Readonly<Record<TicketingSessionStatus, string>> = { scheduled: "Scheduled", cancelled: "Cancelled" }
export const TICKET_KIND: Readonly<Record<TicketingTicketKind, string>> = { general_admission: "General admission", vip: "VIP", comp: "Comp", group: "Group" }
export const REFUND_POLICY: Readonly<Record<TicketingRefundPolicy, string>> = {
  restock: "Refund, place back on sale",
  no_restock: "Refund, place stays off sale",
  non_refundable: "No refunds",
}
export const SECTION_KIND: Readonly<Record<TicketingSectionKind, string>> = { general_admission: "General admission", reserved: "Reserved seating" }
export const ADD_ON_KIND: Readonly<Record<TicketingAddOnKind, string>> = {
  parking: "Parking",
  coat_check: "Coat check",
  merchandise: "Merchandise",
  food_and_beverage: "Food and drink",
}
export const CHANNEL: Readonly<Record<TicketingChannel, string>> = { online: "Online", box_office: "Box office" }
export const CREDENTIAL_STATUS: Readonly<Record<TicketingCredentialStatus, string>> = { active: "Not admitted", admitted: "Admitted", revoked: "Revoked" }
export const SEAT_STATE: Readonly<Record<TicketingSeatState | "selected", string>> = { available: "Available", held: "Held", sold: "Sold", selected: "Selected" }
export const REPORT_GROUP: Readonly<Record<TicketingReportGroup, string>> = {
  event: "Event",
  venue: "Venue",
  staff: "Staff",
  location: "Location",
  channel: "Channel",
  promoter: "Promoter",
}

export const options = <K extends string>(labels: Readonly<Record<K, string>>): { value: K; label: string }[] =>
  (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }))

// ---------------------------------------------------------------- formatting

const DATE_TIME = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
const TIME = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" })

export const formatDateTime = (iso: string | null, timeZone?: string): string => {
  if (!iso) return PAGE.none
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return PAGE.none
  return timeZone ? new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone }).format(date) : DATE_TIME.format(date)
}

export const formatClock = (iso: string | null): string => {
  if (!iso) return PAGE.none
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? PAGE.none : TIME.format(date)
}

export const money = (amount: number, currency: string): string => formatMoney({ amount, currency: currency.toUpperCase() })
export const moneyOrNone = (value: MoneyMinor | null): string => (value ? money(value.amount, value.currency) : PAGE.none)

/** "9:05" from milliseconds left; never negative. */
export const countdown = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`
}

export const sessionLabel = (title: string, startsAt: string, timeZone: string): string => `${title} · ${formatDateTime(startsAt, timeZone)}`

// ---------------------------------------------------------------- events

export const EVENTS = {
  heading: "Events",
  description: "Each event is a Medusa product with one variant per ticket type. Sessions are its dates.",
  caption: "Events",
  statusFilter: "Status",
  allStatuses: "All statuses",
  create: "Create event",
  noVenue: "Add a venue first. Every event takes place in one.",
  goToVenues: "Go to venues",
  title: "Title",
  kind: "Kind",
  venue: "Venue",
  status: "Status",
  sessions: "Sessions",
  actions: "Actions",
  open: "Open",
  openName: (title: string) => `Open ${title}`,
  emptyTitle: "No events yet",
  emptyBody: "Create the first one for a venue. It starts as a draft, so nothing sells until you put it on sale.",
  emptyFilteredTitle: "No events with this status",
  unavailable: "The event list",
  back: "Back to events",
  edit: "Edit event",
  createHeading: "Create event",
  editHeading: "Edit event",
  descriptionField: "Description",
  descriptionHint: "Shown on the event's product page.",
  titleRequired: "Give the event a title.",
  venueRequired: "Pick a venue.",
  created: (title: string) => `${title} created.`,
  saved: "Event saved.",
  product: "Medusa product",
  detailUnavailable: "This event",
} as const

export const SESSIONS = {
  heading: "Sessions",
  scheduleTitle: "Sessions by day",
  scheduleDescription: (timeZone: string) => `Times in the venue's time zone, ${timeZone}.`,
  caption: "Sessions",
  add: "Add session",
  starts: "Starts",
  ends: "Ends",
  capacity: "Capacity",
  salesClose: "Sales close",
  salesCloseHint: "Leave empty to sell until the session starts.",
  status: "Status",
  edit: "Edit",
  editName: (when: string) => `Edit session ${when}`,
  empty: "No sessions yet. Add one to start selling.",
  addHeading: "Add session",
  editHeading: "Edit session",
  timesHint: "Typed in your browser's time zone.",
  startsRequired: "Choose when the session starts.",
  endsAfter: "The session must end after it starts.",
  capacityWhole: "Capacity is a whole number above 0.",
  capacityHint: "Cannot drop below what is sold and held.",
  saved: "Session saved.",
} as const

export const TICKET_TYPES = {
  heading: "Ticket types",
  sessionLabel: "Session",
  noSession: "Add a session first. Ticket types belong to a session.",
  caption: "Ticket types",
  add: "Add ticket type",
  name: "Name",
  kind: "Kind",
  section: "Section",
  price: "Price",
  priceHint: (currency: string) => `In ${currency}. A comp is 0.`,
  priceNoCurrency: "The store currency did not load, so prices cannot be typed. Reload the page.",
  noPrice: "No price in the default region",
  admits: "Admits",
  admitsHint: "People per ticket. A group ticket admits more than one.",
  allotment: "Allotment",
  allotmentHint: "People this type can sell. Cannot drop below what is sold and held.",
  refunds: "Refunds",
  upgrades: "Upgrades to",
  upgradesHint: "Ticket types in this session a holder can upgrade to.",
  noUpgrades: "None",
  noOtherTypes: "Add another ticket type to this session to offer upgrades.",
  edit: "Edit",
  editName: (name: string) => `Edit ${name}`,
  empty: "No ticket types for this session yet.",
  addHeading: "Add ticket type",
  editHeading: (name: string) => `Edit ${name}`,
  nameRequired: "Name the ticket type.",
  sectionRequired: "Pick the section it sells.",
  priceInvalid: "Type a price such as 45 or 45.50.",
  wholeNumber: "Use a whole number above 0.",
  saved: "Ticket type saved.",
} as const

export const ADD_ONS = {
  heading: "Add-ons",
  description: "Medusa products sold with the tickets: parking, coat check, merchandise, food and drink. Each keeps its own stock.",
  caption: "Add-ons",
  title: "Item",
  kind: "Kind",
  price: "Price",
  remove: "Remove",
  removeName: (title: string) => `Remove ${title}`,
  empty: "No add-ons for this event.",
  variant: "Product variant id",
  variantHint: "The variant id from the product's page, such as variant_01H…",
  variantRequired: "Paste a variant id.",
  add: "Add add-on",
  added: "Add-on added.",
  removed: "Add-on removed.",
} as const

// ---------------------------------------------------------------- venues

export const VENUES = {
  heading: "Venues",
  description: "Where events take place. Sections are general admission (a capacity) or reserved (numbered seats).",
  caption: "Venues",
  create: "Add venue",
  name: "Name",
  address: "Address",
  timeZone: "Time zone",
  timeZoneHint: "An IANA name such as America/New_York. Session times show in it.",
  stockLocation: "Stock location id",
  stockLocationHint: "Optional. The Medusa stock location add-ons ship from.",
  sections: "Sections",
  sectionLine: (name: string, kind: TicketingSectionKind, capacity: number, seats: number) =>
    kind === "reserved" ? `${name}: reserved, ${seats} seats` : `${name}: general admission, ${capacity} people`,
  edit: "Edit",
  editName: (name: string) => `Edit ${name}`,
  emptyTitle: "No venues yet",
  emptyBody: "Add the showroom's exhibition hall, with its sections, before creating events.",
  unavailable: "The venue list",
  createHeading: "Add venue",
  editHeading: (name: string) => `Edit ${name}`,
  sectionsFixed: "Sections are fixed once tickets sell. Add a new venue to change them.",
  sectionName: "Section name",
  sectionKind: "Seating",
  capacity: "Capacity",
  rows: "Rows",
  rowsHint: "Row names separated by commas, such as A, B, C.",
  seatsPerRow: "Seats per row",
  addSection: "Add section",
  removeSection: "Remove section",
  removeSectionName: (index: number) => `Remove section ${index}`,
  sectionHeading: (index: number) => `Section ${index}`,
  nameRequired: "Name the venue.",
  timeZoneInvalid: "Use an IANA time zone such as Europe/London.",
  sectionNameRequired: "Name the section.",
  rowsRequired: "List at least one row.",
  wholeNumber: "Use a whole number above 0.",
  needSection: "Add at least one section.",
  saved: "Venue saved.",
} as const

// ---------------------------------------------------------------- sales

export const SALES = {
  heading: "Sales",
  description: "Confirmed sales from both channels, newest first.",
  caption: "Ticket sales",
  session: "Session",
  allSessions: "All sessions",
  channel: "Channel",
  allChannels: "All channels",
  staff: "Staff user id",
  staffHint: "Sales one staff member took at the box office.",
  promoter: "Promoter",
  allPromoters: "All promoters",
  apply: "Apply filters",
  clear: "Clear filters",
  soldAt: "Sold at",
  tickets: "Tickets",
  ticketsCount: (tickets: number, people: number) => (tickets === people ? `${tickets}` : `${tickets} (${people} people)`),
  total: "Total",
  order: "Order",
  emptyTitle: "No confirmed sales yet",
  emptyBody: "Sales appear here once a box-office card or an online checkout completes.",
  emptyFilteredTitle: "No sales match these filters",
  emptyFilteredBody: "Clear a filter to see more.",
  unavailable: "The sales list",
} as const

// ---------------------------------------------------------------- box office

export const BOX = {
  heading: "Box office",
  description: "Sell at the counter: hold the places, take the card, hand over the tickets.",
  event: "Event",
  pickEvent: "Choose an event",
  session: "Session",
  pickSession: "Choose a session",
  noEvents: "No event is on sale. Put an event on sale in Events first.",
  eventsUnavailable: "The event list",
  refresh: "Refresh availability",
  ticketsHeading: "Tickets",
  left: (tickets: number) => (tickets === 0 ? "Sold out" : `${tickets} left`),
  soldOut: "Sold out",
  decrease: (name: string) => `One fewer ${name}`,
  increase: (name: string) => `One more ${name}`,
  quantity: (name: string) => `${name} quantity`,
  seatsChosen: (labels: string) => (labels ? `Seats: ${labels}` : "Pick seats on the map"),
  availabilityUnavailable: "Live availability",
  addOnsHeading: "Add-ons",
  buyerHeading: "Buyer",
  email: "Buyer email",
  emailHint: "The tickets and receipt go here.",
  promoter: "Promoter",
  noPromoter: "No promoter",
  hold: "Hold tickets",
  holding: "Holding…",
  toRegister: "Sell at the register",
  toRegisterBusy: "Opening the register…",
  toRegisterHint: "Holds the tickets in a register cart, so cash, Terminal and split payments are available and add-ons can join the same sale.",
  noRegisterLocation: "Map a Square location in Square sync before selling tickets at the register.",
  nothingChosen: "Choose at least one ticket.",
  emailInvalid: "Check the email address.",
  heldHeading: "Held for this buyer",
  heldUntil: (time: string) => `Held until ${time}`,
  timeLeft: (left: string) => `${left} left`,
  announce5: "5 minutes left on this hold.",
  announce1: "1 minute left on this hold.",
  expiredTitle: "This hold ran out",
  expiredBody: "Nothing was charged. Hold the tickets again.",
  total: "Total",
  ticketLine: (count: number, name: string) => `${count} × ${name}`,
  seatLine: (row: string, number: string) => `Row ${row}, seat ${number}`,
  addOnLine: (count: number) => `${count} × add-on`,
  release: "Release hold",
  releasing: "Releasing…",
  released: "Hold released. The places are back on sale.",
  charge: (amount: string) => `Charge ${amount}`,
  charging: "Charging…",
  cardHeading: "Card",
  cardHost: "Card details, entered in Square's form",
  cardLoading: "Loading Square's card form…",
  cardFailedTitle: "Square's card form did not load",
  cardSetupLoading: "Checking card payments…",
  cardNoLocation: "Card payments are not set up for this business. Map a Square location in Square sync first.",
  cardNotEnabled: "Square's Web Payments are not enabled for the mapped location, so cards cannot be taken here.",
  cardSetupFailed: "Card payment settings did not load.",
  zeroTotal: "This sale costs nothing, but the checkout route still needs a Square card source. Use the POS register for comps.",
  issuedHeading: (count: number) => (count === 1 ? "1 ticket issued" : `${count} tickets issued`),
  orderLine: (orderId: string) => `Medusa order ${orderId}`,
  paymentLine: (paymentId: string | null) => (paymentId ? `Square payment ${paymentId}` : "Complimentary, no payment taken"),
  ticket: (index: number) => `Ticket ${index}`,
  admits: (count: number) => (count === 1 ? "Admits 1" : `Admits ${count}`),
  credential: "Ticket id",
  qr: "QR code payload",
  qrHint: "Encode this as the QR code. The ticket email carries the same code.",
  copy: "Copy code",
  copyName: (index: number) => `Copy the code of ticket ${index}`,
  copied: "Copied",
  newSale: "New sale",
  checkHold: "Check hold",
  upgradeHeading: "Upgrade held",
  upgradeBody: "Charge the difference to issue the new ticket. The old one stops admitting once this is paid.",
} as const

/** A hold that is no longer waiting for payment, said in words. */
export const HOLD_STATUS: Readonly<Record<TicketingHoldStatus, string>> = {
  held: "Held, waiting for payment.",
  confirmed: "Paid. The tickets were issued with this sale.",
  released: "Released. The places are back on sale.",
  expired: "Ran out. Nothing was charged.",
}

export const SEATS = {
  heading: "Seats",
  legend: "Seat states",
  sectionName: (name: string) => `${name} seats`,
  row: (row: string) => `Row ${row}`,
  seatName: (row: string, number: string, state: string) => `Row ${row}, seat ${number}, ${state.toLowerCase()}`,
  typeFor: (section: string) => `Ticket type for ${section}`,
  noType: "No ticket type sells this section in this session.",
  unavailableTitle: "The seat map is not available on this server yet",
  unavailableBody: "Reserved tickets cannot be chosen by seat here. General admission still sells.",
  failed: "The seat map did not load.",
} as const

// ---------------------------------------------------------------- admissions

export const ADMISSIONS = {
  heading: "Admissions",
  description: "Scan tickets at the door. A 2D scanner types the code and presses Enter; you can also type it.",
  session: "Session at the door",
  anySession: "Any session (the code says which)",
  field: "Scan or type the ticket code",
  fieldHint: "Stays ready after every scan.",
  admitted: "Admitted",
  refused: "Refused",
  admits: (count: number) => (count === 1 ? "Admits 1 person" : `Admits ${count} people`),
  failedTitle: "This scan did not reach Medusa",
  failedBody: "Scan again. Nothing was recorded.",
  waiting: "Checking…",
  queued: (count: number) => `${count} more waiting`,
  ready: "Ready to scan",
  recentHeading: "Recent scans",
  recentEmpty: "Scans at this desk appear here.",
  recentLine: (time: string, verdict: string, detail: string) => `${time} · ${verdict}${detail ? ` · ${detail}` : ""}`,
  codeTail: (tail: string) => `code …${tail}`,
} as const

export const REFUSAL: Readonly<Record<TicketingAdmissionRefusal, string>> = {
  invalid: "Not a valid ticket. The code was edited, forged or is for another business.",
  wrong_session: "This ticket is for another session.",
  already_admitted: "Already admitted.",
  revoked: "This ticket was refunded or replaced.",
  session_ended: "This session has ended.",
}

export const alreadyAdmittedAt = (iso: string | null): string => (iso ? `Already admitted at ${formatClock(iso)}.` : REFUSAL.already_admitted)

// ---------------------------------------------------------------- attendees

export const ATTENDEES = {
  heading: "Attendees",
  description: "Everyone holding a ticket for a session. Refund or upgrade from here.",
  caption: "Attendees",
  session: "Session",
  pickSession: "Choose a session to see its attendees.",
  search: "Search",
  searchHint: "Email, ticket id or order id.",
  searchButton: "Search",
  status: "Status",
  allStatuses: "All",
  email: "Email",
  noEmail: "No email",
  ticketType: "Ticket type",
  seat: "Seat",
  admits: "Admits",
  statusCol: "Status",
  admittedAt: "Admitted at",
  channel: "Channel",
  order: "Order",
  actions: "Actions",
  upgrade: "Upgrade",
  upgradeName: (email: string) => `Upgrade the ticket of ${email}`,
  refund: "Refund",
  refundName: (email: string) => `Refund the ticket of ${email}`,
  refundSelected: (count: number) => (count === 1 ? "Refund 1 ticket" : `Refund ${count} tickets`),
  oneOrder: "Pick tickets from one order. A refund covers one sale.",
  emptyTitle: "Nobody holds a ticket for this session yet",
  emptyFilteredTitle: "No attendees match",
  emptyFilteredBody: "Try another search or status.",
  unavailable: "The attendee list",
  refundQuestion: (count: number) => (count === 1 ? "Refund 1 ticket?" : `Refund ${count} tickets?`),
  refundConsequence: "This cannot be undone. The tickets stop admitting; their places go back on sale if the ticket type allows it.",
  reason: "Reason",
  reasonHint: "Kept with the refund. Up to 192 characters.",
  reasonRequired: "Say why the tickets are refunded.",
  keep: "Keep tickets",
  refunding: "Refunding…",
  refunded: (amount: string, count: number) => `Refunded ${amount} for ${count === 1 ? "1 ticket" : `${count} tickets`}.`,
  upgradeHeading: "Upgrade ticket",
  upgradeTo: "Upgrade to",
  upgradeNone: "This ticket type has no upgrades in this session.",
  upgradeHold: "Hold upgrade",
  upgradeHolding: "Holding…",
  upgradeCancel: "Cancel",
  upgradeNotActive: "Only a ticket that has not been used can be upgraded.",
} as const

// ---------------------------------------------------------------- promoters

export const PROMOTERS = {
  heading: "Promoters",
  description: "Partners who send buyers with a tracking link. Sales they bring are credited to them.",
  caption: "Promoters",
  add: "Add promoter",
  name: "Name",
  email: "Contact email",
  code: "Tracking code",
  codeHint: "Goes on their links as promoter_code. Lowercase letters, numbers and hyphens, 3 to 40.",
  commission: "Commission",
  commissionField: "Commission (%)",
  commissionHint: "Reported only. The starter never pays commission. Leave empty for none.",
  added: "Added",
  edit: "Edit",
  editName: (name: string) => `Edit ${name}`,
  remove: "Remove",
  removeName: (name: string) => `Remove ${name}`,
  removeQuestion: (name: string) => `Remove ${name}?`,
  removeConsequence: "Their past sales keep the credit. Links with their code stop working.",
  confirmRemove: "Remove promoter",
  keep: "Keep promoter",
  emptyTitle: "No promoters yet",
  emptyBody: "Add a promoter to give them a tracking code for their links.",
  unavailable: "The promoter list",
  addHeading: "Add promoter",
  editHeading: (name: string) => `Edit ${name}`,
  nameRequired: "Name the promoter.",
  codeInvalid: "Use 3 to 40 lowercase letters, numbers or hyphens.",
  emailInvalid: "Check the email address.",
  commissionInvalid: "Use a percentage from 0 to 100, such as 5 or 7.5.",
  saved: "Promoter saved.",
  removed: (name: string) => `${name} removed.`,
  percent: (bps: number | null) => (bps === null ? "None" : `${(bps / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}%`),
} as const

// ---------------------------------------------------------------- reports

export const REPORTS = {
  heading: "Reports",
  description: "Confirmed sales between two dates, grouped. Commission is reported, never paid.",
  caption: (group: string) => `Ticket sales by ${group.toLowerCase()}`,
  groupBy: "Group by",
  from: "From",
  to: "To",
  run: "Show report",
  rangeInvalid: "The start date must be on or before the end date.",
  group: "Group",
  unnamed: "Not set",
  sold: "Tickets sold",
  refunded: "Refunded",
  admitted: "Admitted",
  people: "People",
  gross: "Gross",
  refundedAmount: "Refunded amount",
  net: "Net",
  commission: "Commission",
  totals: "Totals",
  totalsName: "Report totals",
  emptyTitle: "No sales in these dates",
  emptyBody: "Pick a wider range.",
  unavailable: "Reports",
  groupUnsupported: (group: string) => `This server cannot group by ${group.toLowerCase()} yet.`,
  currencyNote: (currency: string) => `Amounts in ${currency}, the store's default currency.`,
} as const
