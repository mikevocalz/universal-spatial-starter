import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { SquareAccessError, SquareApiError } from "../../../modules/square-sync/api"
import { SquareSyncError } from "../../../modules/square-sync/engine"
import { PosError } from "../../../modules/square-sync/pos"
import type { SyncDb } from "../../../modules/square-sync/sql"

// Shared plumbing for the /admin/square-pos and /admin/square-sync routes:
// the signed-in staff member, input parsing and one error shape: Medusa's own
// `{ type, message }` plus a machine `code` (SquarePosError in @acme/commerce/square-pos).

/** The signed-in Medusa admin user (session cookie or bearer JWT); Medusa refuses /admin without one. */
export function actorId(req: MedusaRequest): string {
  const id = (req as MedusaRequest & { auth_context?: { actor_id?: string } }).auth_context?.actor_id
  if (!id) throw new PosError("forbidden", "Sign in as staff.")
  return id
}

/** Medusa's error `type` (MedusaError.Types) for each status this file answers. */
const TYPE: Record<number, string> = { 400: "invalid_data", 402: "payment_authorization_error", 403: "not_allowed", 404: "not_found", 409: "conflict", 503: "unexpected_state" }
const send = (res: MedusaResponse, status: number, code: string, message: string) => void res.status(status).json({ type: TYPE[status] ?? "unexpected_state", code, message })

const STATUS: Record<PosError["code"], number> = {
  invalid_input: 400,
  not_found: 404,
  forbidden: 403,
  conflict: 409,
  not_connected: 409,
  missing_permission: 409,
  square_unavailable: 503,
  payment_declined: 402,
  amount_mismatch: 409,
  out_of_stock: 409,
  unsupported: 409,
  register_closed: 409,
}

const SYNC_STATUS: Record<string, number> = {
  not_connected: 409,
  binding_taken: 409,
  location_taken: 409,
  duplicate_location: 400,
  invalid_version: 400,
  disabled: 409,
  wrong_direction: 409,
  invalid_amount: 400,
}

/** Runs a handler and maps known refusals to their status; anything else goes to Medusa's error handler. */
export async function handle(res: MedusaResponse, run: () => Promise<unknown>): Promise<void> {
  try {
    const body = await run()
    if (!res.headersSent) res.json(body)
  } catch (error) {
    if (error instanceof PosError) return send(res, STATUS[error.code], error.code, error.message)
    if (error instanceof SquareSyncError) return send(res, SYNC_STATUS[error.code] ?? 400, error.code, error.message)
    if (error instanceof SquareAccessError) {
      const code = error.reason === "unavailable" ? "square_unavailable" : error.reason
      return send(res, error.reason === "unavailable" ? 503 : 409, code, "The Square connection cannot do this right now.")
    }
    if (error instanceof SquareApiError) {
      const code = error.status >= 500 ? "square_unavailable" : error.status === 401 || error.status === 403 ? "missing_permission" : "invalid_input"
      return send(res, error.status >= 500 ? 503 : 409, code, "Square refused the request.")
    }
    throw error
  }
}

export function parse<T extends z.ZodTypeAny>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value)
  if (!result.success) throw new PosError("invalid_input", "Some fields are missing or not valid.")
  return result.data
}

export const ids = {
  location: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/),
  register: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/),
  key: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  medusa: z.string().trim().min(1).max(64),
}

export const page = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
})

/** Bindings whose organization names this user a manager. Sync administration is scoped to these. */
export async function managedBindings(db: SyncDb, userId: string): Promise<string[]> {
  const rows = await db.query<{ id: string }>(
    `SELECT b.id FROM square_binding b JOIN square_pos_staff s ON s.organization_id = b.organization_id AND s.user_id = $1 AND s.role = 'manager' AND s.deleted_at IS NULL
     WHERE b.deleted_at IS NULL`,
    [userId]
  )
  return rows.map((r) => r.id)
}

/** Refuses a binding the user does not manage, as if it did not exist. */
export async function requireManager(db: SyncDb, userId: string, bindingId: string): Promise<void> {
  if (!(await managedBindings(db, userId)).includes(bindingId)) throw new PosError("not_found", "Not found.")
}

/** The binding a sync row belongs to, for routes that name the row. */
export async function bindingOf(db: SyncDb, table: "square_inbox_event" | "square_outbox" | "square_conflict", id: string): Promise<string> {
  const [row] = await db.query<{ binding_id: string | null }>(`SELECT binding_id FROM ${table} WHERE id = $1 AND deleted_at IS NULL`, [id])
  if (!row?.binding_id) throw new PosError("not_found", "Not found.")
  return row.binding_id
}
