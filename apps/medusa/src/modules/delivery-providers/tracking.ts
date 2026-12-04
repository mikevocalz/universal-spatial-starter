// Delivery tracking as a one-way state machine, shared by every provider.
// Provider events can arrive late, twice or out of order (Uber retries a
// webhook up to three times and says nothing about ordering:
// https://developer.uber.com/docs/deliveries/guides/webhooks). A dispatch
// therefore only ever moves forward; an older or repeated event is recorded
// on the timeline and changes nothing.

/** Where a dispatch stands, whatever the provider. */
export type DispatchState =
  | "pending" // reserved, provider not yet asked
  | "dispatching" // provider request in flight
  | "ambiguous" // request sent, outcome unknown: needs recovery, never a blind retry elsewhere
  | "failed" // provider refused; nothing exists at the provider
  | "awaiting_assignment" // own driver: no driver yet
  | "dispatched" // courier booked / driver assigned, not collected
  | "picked_up"
  | "delivered"
  | "cancelled"
  | "returned"

export const TERMINAL_STATES: readonly DispatchState[] = ["delivered", "cancelled", "returned", "failed"]

/** Progress order. Terminal outcomes rank above every live state. */
const RANK: Record<DispatchState, number> = {
  pending: 0,
  dispatching: 0,
  ambiguous: 0,
  failed: 9,
  awaiting_assignment: 1,
  dispatched: 2,
  picked_up: 3,
  delivered: 9,
  cancelled: 9,
  returned: 9,
}

export function stateRank(state: DispatchState): number {
  return RANK[state]
}

/** Uber Direct delivery statuses (delivery status webhook) to our states. */
export function uberStatusToState(status: string): DispatchState | undefined {
  switch (status) {
    case "pending":
    case "pickup":
      return "dispatched"
    case "pickup_complete":
    case "dropoff":
      return "picked_up"
    case "delivered":
      return "delivered"
    case "canceled":
      return "cancelled"
    case "returned":
      return "returned"
    default:
      return undefined
  }
}

export type TrackingDecision = "apply" | "stale" | "unchanged"

/**
 * Whether an event moving a dispatch to `next` should be applied. Forward
 * moves apply; a terminal state is final; cancelled/returned may overtake any
 * live state (a courier can cancel after pickup and return the goods), but
 * never a delivery.
 */
export function decideTransition(current: DispatchState, next: DispatchState): TrackingDecision {
  if (current === next) return "unchanged"
  if (TERMINAL_STATES.includes(current)) return "stale"
  if (next === "cancelled" || next === "returned") return "apply"
  return stateRank(next) > stateRank(current) ? "apply" : "stale"
}

export type CancelDisclosure =
  | { cancellable: true; feeMinor: 0; requiresAcknowledgement: false; reason: string }
  | { cancellable: true; feeMinor: number; requiresAcknowledgement: true; reason: string }
  | { cancellable: false; reason: string }

/**
 * What cancelling would cost, shown to staff before they confirm. Uber may
 * charge for a delivery once a courier is assigned and refuses to cancel once
 * the order is collected (error noncancelable_delivery). We disclose up to the
 * quoted fee rather than guess a smaller number; the actual charge is Uber's.
 */
export function cancelDisclosure(input: {
  provider: "uber-direct" | "own-driver"
  state: DispatchState
  providerStatus?: string | null
  courierAssigned?: boolean
  feeMinor?: number | null
  currency: string
}): CancelDisclosure {
  if (TERMINAL_STATES.includes(input.state)) return { cancellable: false, reason: `This delivery is already ${input.state}.` }
  if (input.state === "picked_up") return { cancellable: false, reason: "The order has been collected; it can no longer be cancelled. Arrange a return instead." }
  if (input.state === "ambiguous" || input.state === "dispatching") {
    return { cancellable: false, reason: "The courier request has not been confirmed. Resolve the dispatch first." }
  }
  if (input.provider === "own-driver") return { cancellable: true, feeMinor: 0, requiresAcknowledgement: false, reason: "Your own driver: no courier fee." }
  if (input.state === "pending" || input.state === "awaiting_assignment") {
    return { cancellable: true, feeMinor: 0, requiresAcknowledgement: false, reason: "No courier has been booked." }
  }
  const assigned = input.courierAssigned === true || input.providerStatus === "pickup"
  if (!assigned) return { cancellable: true, feeMinor: 0, requiresAcknowledgement: false, reason: "No courier is assigned yet." }
  return {
    cancellable: true,
    feeMinor: input.feeMinor ?? 0,
    requiresAcknowledgement: true,
    reason: "A courier is on the way to collect. Uber Direct may charge up to the full delivery fee.",
  }
}
