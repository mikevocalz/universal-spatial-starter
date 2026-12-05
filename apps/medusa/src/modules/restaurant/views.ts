// JSON shapes the kitchen and customer routes return.
import { allowedActions, canRejectItems, customerStatusText } from "./kitchen-state"
import { waitingToStart } from "./prep-window"
import type { Ticket, TicketItem } from "./service"

const iso = (value: Date | string | null | undefined) => (value ? new Date(value).toISOString() : null)

/** What staff see: the whole ticket, its lines and the buttons that apply. */
export function staffTicketView(ticket: Ticket, items: TicketItem[], now = new Date()) {
  return {
    id: ticket.id,
    order_id: ticket.order_id,
    display_id: ticket.display_id,
    location_id: ticket.location_id,
    fulfillment_mode: ticket.fulfillment_mode,
    handoff_detail: ticket.handoff_detail,
    status: ticket.status,
    version: ticket.version,
    reason: ticket.reason,
    allowed_actions: allowedActions(ticket.status).filter((action) => action !== "start" || !waitingToStart(ticket.prep_not_before, now)),
    can_reject_items: canRejectItems(ticket.status) && items.filter((i) => i.status === "active").length > 1,
    timestamps: {
      received_at: iso(ticket.received_at),
      promised_at: iso(ticket.promised_at),
      ...(ticket.prep_not_before ? { prep_not_before: iso(ticket.prep_not_before) } : {}),
      accepted_at: iso(ticket.accepted_at),
      preparing_at: iso(ticket.preparing_at),
      ready_at: iso(ticket.ready_at),
      handed_off_at: iso(ticket.handed_off_at),
      rejected_at: iso(ticket.rejected_at),
      cancelled_at: iso(ticket.cancelled_at),
    },
    items: items.map((i) => ({
      id: i.id,
      title: i.title,
      quantity: i.quantity,
      modifiers: i.modifiers.map((m) => ({ group: m.group, name: m.name })),
      note: i.note,
      status: i.status,
      rejected_reason: i.rejected_reason,
    })),
  }
}

/** What the customer sees: status in words and times, the lines the kitchen could not make. No staff notes. */
export function customerTicketView(ticket: Ticket, items: TicketItem[]) {
  return {
    status: ticket.status,
    status_text: customerStatusText(ticket.status, ticket.fulfillment_mode),
    fulfillment_mode: ticket.fulfillment_mode,
    received_at: iso(ticket.received_at),
    promised_at: iso(ticket.promised_at),
    ...(ticket.prep_not_before ? { scheduled_for: iso(ticket.promised_at) } : {}),
    ready_at: iso(ticket.ready_at),
    handed_off_at: iso(ticket.handed_off_at),
    rejected_items: items.filter((i) => i.status === "rejected").map((i) => ({ title: i.title, quantity: i.quantity })),
  }
}
