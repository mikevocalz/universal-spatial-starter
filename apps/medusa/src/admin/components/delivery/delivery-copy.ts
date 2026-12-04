// Every word on Orders > Local delivery, and the small pure helpers that
// choose between them (tested in src/__tests__/delivery-admin.unit.spec.ts).
import type { DispatchState, QueueFilter, StaffDispatch, TimelineEntry, Tone } from "./delivery-types"

export const PAGE = {
  title: "Local delivery",
  intro: "Orders your own drivers deliver. Assign a driver, then record when they collect the order and who received it.",
  loading: "Loading deliveries…",
  off: "Local delivery is switched off. Set DELIVERY_OWN_DRIVER_ENABLED=true on the Medusa server and restart it to offer it at checkout.",
  on: "Local delivery is on. Shoppers see it at checkout when a delivery zone covers their address.",
  onTag: "On",
  offTag: "Off",
  loadFailed: "Deliveries didn't load",
  tryAgain: "Try again",
  dismiss: "Dismiss",
  dismissName: "Dismiss message",
}

export const QUEUE = {
  heading: "Delivery queue",
  filterLabel: "Show",
  empty: { title: "No deliveries here", body: "New local delivery orders appear here as soon as they are placed." },
  refresh: "Refresh",
  refreshing: "Refreshing…",
  order: "Order",
  placed: "Placed",
  driver: "Driver",
  status: "Status",
  actions: "Actions",
  noDriver: "No driver yet",
  open: "Open",
  openName: (orderId: string) => `Open delivery for order ${orderId}`,
}

export const FILTERS: readonly { value: QueueFilter; label: string }[] = [
  { value: "open", label: "Not delivered yet" },
  { value: "awaiting_assignment", label: "Needs a driver" },
  { value: "on_the_road", label: "With a driver" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
]

export const STATE_LABEL: Record<DispatchState, string> = {
  awaiting_assignment: "Needs a driver",
  assigned: "Driver assigned",
  picked_up: "Collected",
  delivered: "Delivered",
  cancelled: "Cancelled",
}

export const STATE_TONE: Record<DispatchState, Tone> = {
  awaiting_assignment: "orange",
  assigned: "blue",
  picked_up: "blue",
  delivered: "green",
  cancelled: "neutral",
}

export const DETAIL = {
  heading: "Delivery",
  none: { title: "Choose a delivery", body: "Open a delivery from the queue to assign a driver or record its progress." },
  timeline: "Timeline",
  notApplied: "Not applied: already further along",
  repeated: "Repeated: already recorded",
  reassigned: "Reassigned",
  assignLabel: "Driver",
  choose: "Choose a driver",
  assign: "Assign driver",
  assigning: "Assigning…",
  noDrivers: "Add a driver below before assigning this delivery.",
  collected: "Mark collected",
  collecting: "Saving…",
  recipientLabel: "Received by",
  recipientHint: "The person who took the delivery. The time is recorded when you press the button.",
  delivered: "Mark delivered",
  delivering: "Saving…",
  cancel: "Cancel delivery",
  cancelling: "Cancelling…",
  keep: "Keep delivery",
  cancelConfirm: "Cancel this delivery? The order's fulfillment is cancelled too. This can't be undone.",
  retry: "Create fulfillment again",
  retrying: "Retrying…",
  fulfillmentFailed: "Medusa could not create the fulfillment for this order. Check the order's stock location, then create it again.",
  proof: (name: string, when: string) => `Received by ${name} at ${when}`,
  timesIn: (zone: string) => `Times in ${zone}`,
}

export const DRIVERS = {
  heading: "Drivers",
  description: "Only a display name is stored. Each driver carries up to their limit of deliveries at once.",
  empty: { title: "No drivers yet", body: "Add the people who deliver for you." },
  nameLabel: "Name",
  limitLabel: "Deliveries at once",
  limitHint: "Between 1 and 20.",
  add: "Add driver",
  adding: "Adding…",
  load: (open: number, max: number) => `${open} of ${max} deliveries`,
  inactive: "Off the rota",
  deactivate: "Take off rota",
  activate: "Put back on rota",
  deactivateName: (name: string) => `Take ${name} off the rota`,
  activateName: (name: string) => `Put ${name} back on the rota`,
  nameRequired: "Enter the driver's name.",
  limitInvalid: "Enter a number between 1 and 20.",
}

export const DONE = {
  assigned: (driver: string) => `Assigned to ${driver}.`,
  collected: "Marked collected. The customer is told it's on the way.",
  delivered: "Marked delivered. The customer is told it has arrived.",
  cancelled: "Delivery cancelled.",
  retried: "Fulfillment created.",
  notApplied: "Nothing changed. This step was already recorded, or the delivery is further along.",
  driverAdded: (name: string) => `${name} added.`,
}

export const FAILED = "That didn't work"

/** What staff can do next with a delivery. */
export function actionsFor(d: Pick<StaffDispatch, "state" | "driver_id" | "fulfillment_id" | "cancel">) {
  const live = d.state !== "delivered" && d.state !== "cancelled"
  return {
    retry: live && !d.fulfillment_id,
    assign: Boolean(d.fulfillment_id) && (d.state === "awaiting_assignment" || d.state === "assigned"),
    collected: Boolean(d.fulfillment_id && d.driver_id) && d.state === "assigned",
    delivered: Boolean(d.fulfillment_id && d.driver_id) && (d.state === "assigned" || d.state === "picked_up"),
    cancel: d.cancel.cancellable,
  }
}

/** One timeline line: the state, and why it did not apply when it did not. */
export function timelineLabel(entry: TimelineEntry): string {
  if (entry.note === "reassigned") return DETAIL.reassigned
  const label = STATE_LABEL[entry.status] ?? entry.status
  if (entry.applied) return label
  return `${label}. ${entry.note === "unchanged" ? DETAIL.repeated : DETAIL.notApplied}`
}

/** An instant shown in the delivery zone's time zone, or the browser's when the zone is unknown. */
export function formatAt(iso: string | null, timeZone: string | null, locale?: string): string {
  if (!iso) return ""
  const options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short", ...(timeZone ? { timeZone } : {}) }
  return new Intl.DateTimeFormat(locale, options).format(new Date(iso))
}

/** The driver limit field, or an error. */
export function parseLimit(text: string): number | null {
  const n = Number(text.trim())
  return Number.isInteger(n) && n >= 1 && n <= 20 ? n : null
}
