// A local delivery as a one-way state machine. Staff press buttons twice,
// two tabs send the same step, a slow request lands after a newer one: a
// dispatch therefore only moves forward, and an older or repeated step is
// recorded on the timeline and changes nothing.

export const DISPATCH_STATES = ["awaiting_assignment", "assigned", "picked_up", "delivered", "cancelled"] as const
export type DispatchState = (typeof DISPATCH_STATES)[number]

export const TERMINAL_STATES: readonly DispatchState[] = ["delivered", "cancelled"]
/** States in which a driver is carrying the job. */
export const OPEN_STATES: readonly DispatchState[] = ["assigned", "picked_up"]

const RANK: Record<DispatchState, number> = { awaiting_assignment: 0, assigned: 1, picked_up: 2, delivered: 9, cancelled: 9 }

export function isDispatchState(value: string): value is DispatchState {
  return (DISPATCH_STATES as readonly string[]).includes(value)
}

export type TrackingDecision = "apply" | "stale" | "unchanged"

/** Whether a step moving a dispatch to `next` applies. Forward moves apply; a terminal state is final. */
export function decideTransition(current: DispatchState, next: DispatchState): TrackingDecision {
  if (current === next) return "unchanged"
  if (TERMINAL_STATES.includes(current)) return "stale"
  if (next === "cancelled") return current === "picked_up" ? "stale" : "apply"
  return RANK[next] > RANK[current] ? "apply" : "stale"
}

/** Whether staff may cancel, and if not, why. Own drivers carry no courier fee. */
export function cancelRule(state: DispatchState): { cancellable: true } | { cancellable: false; reason: string } {
  if (state === "delivered") return { cancellable: false, reason: "This delivery is already delivered." }
  if (state === "cancelled") return { cancellable: false, reason: "This delivery is already cancelled." }
  if (state === "picked_up") return { cancellable: false, reason: "The driver has collected the order, so it can no longer be cancelled. Arrange a return instead." }
  return { cancellable: true }
}
