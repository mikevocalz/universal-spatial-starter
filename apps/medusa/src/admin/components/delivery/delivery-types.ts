// Response shapes of the delivery admin routes, mirrored from src/delivery/views.ts
// and src/fulfillment-providers.ts for the browser bundle. No imports, so the
// server's unit tests can load the screen helpers in ./delivery-copy.ts.
export type DispatchState = "awaiting_assignment" | "assigned" | "picked_up" | "delivered" | "cancelled"

export type TimelineEntry = { status: DispatchState; at: string | null; applied: boolean; note: string | null; actor_id: string | null }

export type StaffDispatch = {
  id: string
  order_id: string
  provider: "own-driver"
  state: DispatchState
  driver_id: string | null
  fulfillment_id: string | null
  time_zone: string | null
  last_error: string | null
  proof: { recipient_name?: string; delivered_at?: string; note?: string } | null
  created_at: string | null
  last_event_at: string | null
  needs_attention: boolean
  cancel: { cancellable: boolean; reason: string | null }
  timeline?: TimelineEntry[]
}

/** A recorded step: applied, or already recorded (duplicate, unchanged), or older than the current state (stale). */
export type StepResult = { dispatch: StaffDispatch; outcome: "applied" | "duplicate" | "stale" | "unchanged" }

export type Driver = { id: string; name: string; active: boolean; location_id: string | null; max_open_jobs: number; open_jobs: number }

export type ProviderStatus = { provider: "manual" | "own-driver"; enabled: boolean; missing: string[] }

export type QueueFilter = "open" | "awaiting_assignment" | "on_the_road" | "delivered" | "cancelled"

/** Tag tints, as components/pos/pos-ui.tsx names them. */
export type Tone = "green" | "orange" | "red" | "neutral" | "blue"
