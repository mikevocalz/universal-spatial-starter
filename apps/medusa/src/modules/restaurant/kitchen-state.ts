// The kitchen ticket's state machine, with no I/O.
//
//   received ─accept→ accepted ─start→ preparing ─ready→ ready ─handoff→ handed_off
//      │                 │                 │                 │
//      └─reject→ rejected└────────── cancel ─────────────────┴→ cancelled
//
// handed_off, rejected and cancelled are final. Rejecting single items is not
// a state change; it is allowed while the food is not yet ready.
import { MedusaError } from "@medusajs/framework/utils"

import type { FulfillmentMode } from "./menu"

export const TICKET_STATUSES = ["received", "accepted", "preparing", "ready", "handed_off", "rejected", "cancelled"] as const
export type TicketStatus = (typeof TICKET_STATUSES)[number]

export const TICKET_ACTIONS = ["accept", "start", "ready", "handoff", "reject", "cancel"] as const
export type TicketAction = (typeof TICKET_ACTIONS)[number]

export const isTicketAction = (value: unknown): value is TicketAction =>
  typeof value === "string" && (TICKET_ACTIONS as readonly string[]).includes(value)

const NEXT: Record<TicketAction, { from: readonly TicketStatus[]; to: TicketStatus }> = {
  accept: { from: ["received"], to: "accepted" },
  start: { from: ["accepted"], to: "preparing" },
  ready: { from: ["preparing"], to: "ready" },
  handoff: { from: ["ready"], to: "handed_off" },
  reject: { from: ["received"], to: "rejected" },
  cancel: { from: ["accepted", "preparing", "ready"], to: "cancelled" },
}

export const FINAL_STATUSES: readonly TicketStatus[] = ["handed_off", "rejected", "cancelled"]
export const ACTIVE_STATUSES: readonly TicketStatus[] = ["received", "accepted", "preparing", "ready"]

/** The timestamp column each status sets when entered. */
export const STATUS_TIMESTAMP: Record<TicketStatus, string> = {
  received: "received_at",
  accepted: "accepted_at",
  preparing: "preparing_at",
  ready: "ready_at",
  handed_off: "handed_off_at",
  rejected: "rejected_at",
  cancelled: "cancelled_at",
}

/** The status an action leads to, or a NOT_ALLOWED error naming why not. */
export function nextStatus(current: TicketStatus, action: TicketAction): TicketStatus {
  const rule = NEXT[action]
  if (!rule.from.includes(current)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `A ${label(current)} order cannot be ${PAST[action]}.`)
  }
  return rule.to
}

/** Actions staff can take from a status, for the kitchen screen's buttons. */
export function allowedActions(current: TicketStatus): TicketAction[] {
  return TICKET_ACTIONS.filter((action) => NEXT[action].from.includes(current))
}

/** Items may be rejected (sold out, can't be made) until the order is ready. */
export function canRejectItems(current: TicketStatus): boolean {
  return current === "received" || current === "accepted" || current === "preparing"
}

const PAST: Record<TicketAction, string> = {
  accept: "accepted",
  start: "started",
  ready: "marked ready",
  handoff: "handed off",
  reject: "rejected",
  cancel: "cancelled",
}

function label(status: TicketStatus): string {
  return status === "handed_off" ? "handed-off" : status
}

/** The customer-order event (business notifications, #126) a change should send, if any. */
export type CustomerOrderEvent = "order_accepted" | "ready_for_pickup" | "out_for_delivery" | "delivered"

export function notificationFor(to: TicketStatus, mode: FulfillmentMode): CustomerOrderEvent | undefined {
  if (to === "accepted") return "order_accepted"
  // Dine-in food is brought to the table: no "come and get it" message.
  if (to === "ready" && (mode === "pickup" || mode === "takeout" || mode === "curbside")) return "ready_for_pickup"
  if (to === "handed_off" && mode === "delivery") return "out_for_delivery"
  return undefined
}

/** What the customer is told, in words, for a status and mode. */
export function customerStatusText(status: TicketStatus, mode: FulfillmentMode): string {
  switch (status) {
    case "received":
      return "Order received"
    case "accepted":
      return "The kitchen accepted your order"
    case "preparing":
      return "Being prepared"
    case "ready":
      if (mode === "delivery") return "Ready, waiting for the courier"
      if (mode === "dine_in") return "Ready, on its way to your table"
      return mode === "curbside" ? "Ready, bringing it out to your car" : "Ready for pickup"
    case "handed_off":
      if (mode === "delivery") return "Out for delivery"
      return mode === "dine_in" ? "Served" : "Picked up"
    case "rejected":
      return "The kitchen could not take this order. Any payment taken is refunded."
    case "cancelled":
      return "Order cancelled. Any payment taken is refunded."
  }
}
