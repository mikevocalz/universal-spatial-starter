// Data client for Commerce > Synchronization (routes/square-sync/page.tsx).
// Every call goes through the admin SDK, so it carries the dashboard's own
// session. Row and page types come from the shared Square contract; the
// overview and reconciliation answers are typed here because the contract
// does not cover them (apps/medusa/src/api/admin/square-sync/route.ts and
// bindings/[id]/reconciliation/route.ts are their source).
import type {
  SquareSyncActionResponse,
  SquareSyncAuditRow,
  SquareSyncConflictRow,
  SquareSyncCustomerRow,
  SquareSyncInboxRow,
  SquareSyncOrderRow,
  SquareSyncOutboxRow,
  SquareSyncPage,
  SquareSyncSettings,
  SquareSyncVariationRow,
} from "../../../../../../packages/commerce/square-pos/contract"

import { sdk } from "../../lib/sdk"

export type {
  SquareSyncAuditRow,
  SquareSyncConflictRow,
  SquareSyncCustomerRow,
  SquareSyncInboxRow,
  SquareSyncOrderRow,
  SquareSyncOutboxRow,
  SquareSyncPage,
  SquareSyncSettings,
  SquareSyncVariationRow,
}

export const SYNC_BASE = "/admin/square-sync"

export type InventoryDirection = "square_to_medusa" | "medusa_to_square" | "none"

export interface SyncBinding {
  id: string
  organization_id: string
  merchant_id: string
  environment: string
  state: "active" | "disconnected"
  connected_at: string
  disconnected_at: string | null
  catalog_stale_at: string | null
}

export interface SyncLocation {
  binding_id: string
  square_location_id: string
  stock_location_id: string
  inventory_direction: InventoryDirection
}

export interface SyncStatusCount {
  binding_id: string | null
  status: string
  n: number
}

export interface SyncOpenConflict {
  id: string
  binding_id: string
  kind: string
  subject: string
  occurrences: number
  updated_at: string
}

export interface SyncRecentEvent {
  id: string
  binding_id: string | null
  event_type: string
  occurred_at: string
  status: string
  status_reason: string | null
  attempts: number
  duplicate_count: number
}

/** GET /admin/square-sync */
export interface SyncOverview {
  bindings: SyncBinding[]
  locations: SyncLocation[]
  inbox: SyncStatusCount[]
  outbox: SyncStatusCount[]
  conflicts: SyncOpenConflict[]
  recent_events: SyncRecentEvent[]
  capabilities: { webhook: boolean; square_api: boolean; environment: "sandbox" | "production" }
}

export type OrderBalance = "balanced" | "unpaid" | "partially_paid" | "partially_refunded" | "refunded" | "overpaid" | "over_refunded" | "total_unknown"

export interface ReconciledOrder {
  square_order_id: string
  state: string
  currency: string | null
  total_minor: number | null
  paid_minor: number
  refunded_minor: number
  payment_count: number
  balance: OrderBalance
}

/** GET /admin/square-sync/bindings/:id/reconciliation */
export interface Reconciliation {
  orders: ReconciledOrder[]
  payments_without_order: number
  needs_attention: number
}

/** POST /admin/square-sync/process */
export interface ProcessResult {
  inbox: { processed: number; ignored: number; conflict: number; failed: number }
  outbox: { sent: number; failed: number; skipped?: "square_api_unavailable" }
}

/**
 * Why a call failed, sorted into the cases the screen words differently.
 * The SDK's FetchError keeps the HTTP status and the body's `message` but
 * drops `code`, so the kind comes from the status.
 */
export type SyncFailureKind = "offline" | "signed_out" | "forbidden" | "missing" | "conflict" | "invalid" | "unavailable" | "server"

export interface SyncFailure {
  kind: SyncFailureKind
  status: number | null
  /** The server's own sentence, when it sent one that is not just the status text. */
  detail: string | null
}

function statusOf(error: unknown): number | null {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status: unknown }).status
    return typeof status === "number" ? status : null
  }
  return null
}

export function toFailure(error: unknown): SyncFailure {
  const status = statusOf(error)
  const raw = error instanceof Error ? error.message.trim() : ""
  const statusText = typeof error === "object" && error !== null && "statusText" in error ? String((error as { statusText: unknown }).statusText) : ""
  const detail = raw && raw !== statusText ? raw : null
  if (status === null) {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false
    return { kind: offline || error instanceof TypeError ? "offline" : "server", status, detail: offline ? null : detail }
  }
  const kind: SyncFailureKind =
    status === 401 ? "signed_out"
    : status === 403 ? "forbidden"
    : status === 404 ? "missing"
    : status === 409 ? "conflict"
    : status === 400 || status === 422 ? "invalid"
    : status === 503 ? "unavailable"
    : "server"
  return { kind, status, detail }
}

const get = <T>(path: string) => sdk.client.fetch<T>(path, { method: "GET" })
const post = <T>(path: string, body?: object) => sdk.client.fetch<T>(path, body ? { method: "POST", body } : { method: "POST" })

/** The list routes that answer SquareSyncPage<Row>. */
export type SyncListName = "variations" | "customers" | "orders" | "inbox" | "outbox" | "conflicts" | "audit"

export interface SyncListRow {
  variations: SquareSyncVariationRow
  customers: SquareSyncCustomerRow
  orders: SquareSyncOrderRow
  inbox: SquareSyncInboxRow
  outbox: SquareSyncOutboxRow
  conflicts: SquareSyncConflictRow
  audit: SquareSyncAuditRow
}

export interface SyncListQuery {
  binding_id?: string
  status?: string
  limit: number
  offset: number
}

function listPath(name: SyncListName, query: SyncListQuery) {
  const params = new URLSearchParams()
  if (query.binding_id) params.set("binding_id", query.binding_id)
  if (query.status) params.set("status", query.status)
  params.set("limit", String(query.limit))
  params.set("offset", String(query.offset))
  return `${SYNC_BASE}/${name}?${params.toString()}`
}

export const syncApi = {
  overview: () => get<SyncOverview>(SYNC_BASE),
  reconciliation: (bindingId: string) => get<Reconciliation>(`${SYNC_BASE}/bindings/${encodeURIComponent(bindingId)}/reconciliation`),
  list: <N extends SyncListName>(name: N, query: SyncListQuery) => get<SquareSyncPage<SyncListRow[N]>>(listPath(name, query)),
  settings: (bindingId: string) => get<SquareSyncSettings>(`${SYNC_BASE}/bindings/${encodeURIComponent(bindingId)}/settings`),
  saveSettings: (bindingId: string, settings: SquareSyncSettings) => post<SquareSyncSettings>(`${SYNC_BASE}/bindings/${encodeURIComponent(bindingId)}/settings`, settings),
  processNow: () => post<ProcessResult>(`${SYNC_BASE}/process`),
  replay: (eventId: string) => post<SquareSyncActionResponse>(`${SYNC_BASE}/inbox/${encodeURIComponent(eventId)}/replay`),
  retry: (outboxId: string) => post<SquareSyncActionResponse>(`${SYNC_BASE}/outbox/${encodeURIComponent(outboxId)}/retry`),
  resolve: (conflictId: string) => post<SquareSyncActionResponse>(`${SYNC_BASE}/conflicts/${encodeURIComponent(conflictId)}/resolve`),
}
