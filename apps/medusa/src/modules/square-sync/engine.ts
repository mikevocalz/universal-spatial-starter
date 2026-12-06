import type { CatalogReferences } from "./inbound-products"
import { squareEnvironment } from "./environment"
import { createHash } from "node:crypto"

import type { CatalogObject, CatalogUpsertObject, InventoryAdjustment, SquareApi } from "./api"
import { readSyncEvent, type InventoryCount, type OrderRef, type SquareEnvelope, type SquarePayment, type SquareRefund } from "./events"
import { applyTerminalCheckoutEvent, applyTerminalRefundEvent, type PosDeps } from "./pos"
import { matchExternalPayment } from "./reconciliation"
import { newId, type SyncDb } from "./sql"

// The Square <-> Medusa sync engine. Rules it keeps, each enforced in SQL:
//
// - One webhook event is stored once (unique merchant + event id); a repeat
//   delivery only bumps duplicate_count and is never processed again.
// - Inventory has one owner per location (square_location_map.inventory_direction).
//   Square-owned locations take Square's absolute counts, newest calculated_at
//   wins (square_stock_watermark), so duplicate, replayed or out-of-order counts
//   cannot move stock twice or backwards. Medusa-owned locations ignore Square
//   counts (no echo loop) and push sales as deltas through the outbox, one
//   idempotency key per order line, which Square also deduplicates.
// - Imported POS orders, payments and refunds are records only: nothing here
//   creates, captures or refunds a payment, and order import never moves stock
//   (the count channel already carries POS sales).
// - Everything is scoped to a binding. Disconnecting retires its locations,
//   cancels its queued writes and ignores its unprocessed events, so a later
//   binding (same merchant or not) starts clean.

export const MAX_ATTEMPTS = 8

export type Direction = "square_to_medusa" | "medusa_to_square" | "none"
export type Binding = {
  id: string
  organization_id: string
  merchant_id: string
  environment: "sandbox" | "production"
  state: "active" | "disconnected"
  catalog_stale_at: Date | null
}

/** What the engine needs from Medusa's own modules (src/square-sync.ts wires these). */
export type MedusaPorts = {
  syncItem(binding: Binding, item: CatalogObject, locations: { square_location_id: string; sales_channel_id: string }[], mapped: ReadonlyMap<string, string>, refs: CatalogReferences): Promise<VariationRegistration[]>
  hideMissingItems(binding: Binding, ids: Set<string>): Promise<void>
  /** Sets an inventory level's stocked quantity (creating the level if missing). */
  setStockedQuantity(inventoryItemId: string, stockLocationId: string, quantity: number): Promise<void>
  /** Variants by SKU, each with its first inventory item. */
  findVariantsBySku(skus: string[], salesChannels?: string[]): Promise<Map<string, { variantId: string; inventoryItemId: string | null }>>
  /** An existing customer with this email; Medusa never creates one from Square. */
  findCustomerIdByEmail(email: string): Promise<string | null>
  /** Stocked quantity per `inventoryItemId@stockLocationId`, for the drift check. */
  getStockedQuantities(pairs: { inventoryItemId: string; stockLocationId: string }[]): Promise<Map<string, number>>
  /** Existing Medusa product categories by exact name; the sync never creates one. */
  findCategoriesByName(names: string[]): Promise<Map<string, string>>
  /** Published products with categories, variants and prices, one page at a time, for a Medusa-owned catalog. */
  listProductsForExport(options: { offset: number; limit: number }): Promise<ExportProduct[]>
}

export type ExportProduct = {
  id: string
  title: string
  description: string | null
  categories: { id: string; name: string }[]
  variants: { id: string; title: string | null; sku: string | null; prices: { amount: number; currency: string }[] }[]
}

export class SquareSyncError extends Error {
  constructor(readonly code: string, message: string) {
    super(message)
  }
}

function must<T>(row: T | undefined): T {
  if (row === undefined) throw new SquareSyncError("row_missing", "An expected row was not returned.")
  return row
}

const isUniqueViolation = (error: unknown) => (error as { code?: string })?.code === "23505"

// ---------------------------------------------------------------- bindings

/** `share` lets events of one binding be processed in parallel while blocking a disconnect; `update` is the disconnect's own lock. */
export async function activeBinding(db: SyncDb, bindingId: string, lock?: "share" | "update"): Promise<Binding | null> {
  const [row] = await db.query<Binding>(
    `SELECT id, organization_id, merchant_id, environment, state, catalog_stale_at FROM square_binding
     WHERE id = $1 AND state = 'active' AND deleted_at IS NULL${lock === "update" ? " FOR UPDATE" : lock === "share" ? " FOR SHARE" : ""}`,
    [bindingId]
  )
  return row ?? null
}

/** Records an authorized Sandbox merchant for an organization. Idempotent for the same pair. */
export async function connectBinding(db: SyncDb, input: { organizationId: string; merchantId: string; now?: Date }): Promise<Binding> {
  const now = input.now ?? new Date()
  return db.tx(async (tx) => {
    const [existing] = await tx.query<Binding>(
      `SELECT id, organization_id, merchant_id, environment, state, catalog_stale_at FROM square_binding
       WHERE state = 'active' AND deleted_at IS NULL AND (merchant_id = $1 OR organization_id = $2) FOR UPDATE`,
      [input.merchantId, input.organizationId]
    )
    if (existing) {
      if (existing.merchant_id === input.merchantId && existing.organization_id === input.organizationId && existing.environment === squareEnvironment()) return existing
      throw new SquareSyncError("binding_taken", "That merchant or organization already has an active Square connection.")
    }
    try {
      const [row] = await tx.query<Binding>(
        `INSERT INTO square_binding (id, organization_id, merchant_id, environment, state, connected_at, catalog_stale_at)
         VALUES ($1, $2, $3, $5, 'active', $4, $4)
         RETURNING id, organization_id, merchant_id, environment, state, catalog_stale_at`,
        [newId("sqbind"), input.organizationId, input.merchantId, now, squareEnvironment()]
      )
      return must(row)
    } catch (error) {
      if (isUniqueViolation(error)) throw new SquareSyncError("binding_taken", "That merchant or organization already has an active Square connection.")
      throw error
    }
  })
}

/** Stops all sync for a binding. Nothing of it is reused by a later connection. */
export async function disconnectBinding(db: SyncDb, bindingId: string, now = new Date()): Promise<boolean> {
  return db.tx(async (tx) => {
    const binding = await activeBinding(tx, bindingId, "update")
    if (!binding) return false
    await tx.query(`UPDATE square_binding SET state = 'disconnected', disconnected_at = $2, updated_at = now() WHERE id = $1`, [bindingId, now])
    await tx.query(`UPDATE square_location_map SET deleted_at = $2, updated_at = now() WHERE binding_id = $1 AND deleted_at IS NULL`, [bindingId, now])
    await tx.query(
      `UPDATE square_outbox SET status = 'cancelled', last_error = 'binding_disconnected', updated_at = now()
       WHERE binding_id = $1 AND status IN ('pending', 'failed')`,
      [bindingId]
    )
    await tx.query(
      `UPDATE square_inbox_event SET status = 'ignored', status_reason = 'binding_disconnected', updated_at = now()
       WHERE binding_id = $1 AND status IN ('pending', 'failed')`,
      [bindingId]
    )
    return true
  })
}

export type LocationSelection = {
  squareLocationId: string
  stockLocationId: string
  direction: Direction
  regionId?: string | null
  salesChannelId?: string | null
}

/** Replaces the binding's selected stock locations and their inventory owner. */
export async function setLocations(db: SyncDb, bindingId: string, locations: LocationSelection[]): Promise<void> {
  const squareIds = new Set(locations.map((l) => l.squareLocationId))
  const stockIds = new Set(locations.map((l) => l.stockLocationId))
  if (squareIds.size !== locations.length || stockIds.size !== locations.length) {
    throw new SquareSyncError("duplicate_location", "Each Square location and each stock location can be selected once.")
  }
  await db.tx(async (tx) => {
    if (!(await activeBinding(tx, bindingId, "update"))) throw new SquareSyncError("not_connected", "This Square connection is not active.")
    await tx.query("UPDATE square_binding SET catalog_stale_at = now() WHERE id = $1", [bindingId])
    await tx.query(`UPDATE square_location_map SET deleted_at = now(), updated_at = now() WHERE binding_id = $1 AND deleted_at IS NULL`, [bindingId])
    for (const l of locations) {
      try {
        await tx.query(
          `INSERT INTO square_location_map (id, binding_id, square_location_id, stock_location_id, inventory_direction, region_id, sales_channel_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [newId("sqloc"), bindingId, l.squareLocationId, l.stockLocationId, l.direction, l.regionId ?? null, l.salesChannelId ?? null]
        )
      } catch (error) {
        if (isUniqueViolation(error)) throw new SquareSyncError("location_taken", "A stock location already follows another Square location.")
        throw error
      }
    }
  })
}

export type VariationRegistration = {
  squareItemId: string
  squareVariationId: string
  squareVersion: string
  sku?: string | null
  variantId: string
  inventoryItemId: string | null
  source: "sku_match" | "manual" | "square_import"
}

/** Registers (or re-points, for a manual mapping) one Square variation. Returns false when the variant is mapped to another variation. */
export async function registerVariation(db: SyncDb, bindingId: string, v: VariationRegistration): Promise<boolean> {
  if (!/^\d+$/.test(v.squareVersion)) throw new SquareSyncError("invalid_version", "Square versions are whole numbers.")
  return db.tx(async (tx) => {
    if (!(await activeBinding(tx, bindingId))) throw new SquareSyncError("not_connected", "This Square connection is not active.")
    if (v.source === "manual") {
      await tx.query(`DELETE FROM square_variation_map WHERE binding_id = $1 AND square_variation_id = $2 AND variant_id <> $3`, [bindingId, v.squareVariationId, v.variantId])
    }
    const inserted = await tx.query(
      `INSERT INTO square_variation_map (id, binding_id, square_item_id, square_variation_id, square_version, sku, variant_id, inventory_item_id, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT DO NOTHING RETURNING id`,
      [newId("sqvar"), bindingId, v.squareItemId, v.squareVariationId, v.squareVersion, v.sku ?? null, v.variantId, v.inventoryItemId, v.source]
    )
    if (inserted.length) {
      if (v.inventoryItemId) {
        await tx.query(
          `UPDATE square_inbox_event SET status = 'pending', attempts = 0, processed_at = NULL, status_reason = 'variation_mapped', updated_at = now()
           WHERE binding_id = $1 AND event_type = 'inventory.count.updated' AND status = 'conflict' AND deleted_at IS NULL
           AND payload #> '{data,object,inventory_counts}' @> jsonb_build_array(jsonb_build_object('catalog_object_id', $2::text))`,
          [bindingId, v.squareVariationId]
        )
      }
      return true
    }
    const updated = await tx.query(
      `UPDATE square_variation_map SET square_version = $3, sku = COALESCE($4, sku), updated_at = now()
       WHERE binding_id = $1 AND square_variation_id = $2 AND variant_id = $5 AND deleted_at IS NULL
         AND square_version::numeric <= $3::numeric RETURNING id`,
      [bindingId, v.squareVariationId, v.squareVersion, v.sku ?? null, v.variantId]
    )
    if (updated.length) return true
    const [same] = await tx.query(
      `SELECT id FROM square_variation_map WHERE binding_id = $1 AND square_variation_id = $2 AND variant_id = $3 AND deleted_at IS NULL`,
      [bindingId, v.squareVariationId, v.variantId]
    )
    return Boolean(same) // a newer version already recorded for the same pair
  })
}

// ---------------------------------------------------------------- conflicts

async function openConflict(db: SyncDb, bindingId: string, kind: string, subject: string, detail: Record<string, unknown>): Promise<void> {
  await db.query(
    `INSERT INTO square_conflict (id, binding_id, kind, subject, detail, status, occurrences)
     VALUES ($1, $2, $3, $4, $5::jsonb, 'open', 1)
     ON CONFLICT (binding_id, kind, subject) WHERE deleted_at IS NULL
     DO UPDATE SET detail = EXCLUDED.detail, status = 'open', occurrences = square_conflict.occurrences + 1, updated_at = now()`,
    [newId("sqcfl"), bindingId, kind, subject, JSON.stringify(detail)]
  )
}

export async function resolveConflict(db: SyncDb, conflictId: string): Promise<boolean> {
  const rows = await db.query(`UPDATE square_conflict SET status = 'resolved', updated_at = now() WHERE id = $1 AND status = 'open' RETURNING id`, [conflictId])
  return rows.length > 0
}

// ---------------------------------------------------------------- inbox

export type ReceiveResult = { id: string; duplicate: boolean; status: string }

/** Stores a verified webhook. A repeat of the same event id is counted, never stored or processed twice. */
export async function receiveEvent(db: SyncDb, envelope: SquareEnvelope): Promise<ReceiveResult> {
  const [row] = await db.query<{ id: string; inserted: boolean; status: string }>(
    `WITH binding AS (
       SELECT id FROM square_binding WHERE merchant_id = $2 AND environment = $7 AND state = 'active' AND deleted_at IS NULL
     )
     INSERT INTO square_inbox_event (id, binding_id, merchant_id, event_id, event_type, occurred_at, payload, status, status_reason, attempts, duplicate_count)
     VALUES ($1, (SELECT id FROM binding), $2, $3, $4, $5, $6::jsonb,
       CASE WHEN EXISTS (SELECT 1 FROM binding) THEN 'pending' ELSE 'ignored' END,
       CASE WHEN EXISTS (SELECT 1 FROM binding) THEN NULL ELSE 'no_active_binding' END, 0, 0)
     ON CONFLICT (merchant_id, event_id) WHERE deleted_at IS NULL
     DO UPDATE SET duplicate_count = square_inbox_event.duplicate_count + 1, updated_at = now()
     RETURNING id, (xmax = 0) AS inserted, status`,
    [newId("sqin"), envelope.merchant_id, envelope.event_id, envelope.type, new Date(envelope.created_at), JSON.stringify(envelope), squareEnvironment()]
  )
  const stored = must(row)
  return { id: stored.id, duplicate: !stored.inserted, status: stored.status }
}

/** Puts an event back in the queue. Replaying is safe: every handler is idempotent. */
export async function replayEvent(db: SyncDb, inboxId: string): Promise<boolean> {
  const rows = await db.query(
    `UPDATE square_inbox_event e SET status = 'pending', status_reason = 'replayed', attempts = 0, updated_at = now()
     FROM square_binding b
     WHERE e.id = $1 AND b.id = e.binding_id AND b.state = 'active' AND e.status <> 'pending'
       AND e.event_type NOT LIKE 'booking.%' RETURNING e.id`,
    [inboxId]
  )
  return rows.length > 0
}

type Outcome = { status: "processed" | "ignored" | "conflict"; reason?: string }
type InboxRow = { id: string; binding_id: string | null; merchant_id: string; event_id: string; occurred_at: Date; payload: SquareEnvelope }

export type ProcessSummary = { processed: number; ignored: number; conflict: number; failed: number }

/**
 * Processes queued events, one transaction each. A failed event waits one
 * minute per attempt before it is tried again, up to MAX_ATTEMPTS; replay resets it. Concurrent workers claim
 * different rows (FOR UPDATE SKIP LOCKED); the per-object watermarks make the
 * result the same whatever order they finish in.
 */
export async function processInbox(db: SyncDb, ports: MedusaPorts, options: { limit?: number; pos?: PosDeps | null } = {}): Promise<ProcessSummary> {
  const summary: ProcessSummary = { processed: 0, ignored: 0, conflict: 0, failed: 0 }
  const limit = options.limit ?? 100
  for (let i = 0; i < limit; i++) {
    const outcome = await db.tx(async (tx) => {
      const [row] = await tx.query<InboxRow>(
        `SELECT id, binding_id, merchant_id, event_id, occurred_at, payload FROM square_inbox_event
         WHERE deleted_at IS NULL AND attempts < $1
           AND EXISTS (SELECT 1 FROM square_binding b WHERE b.id = binding_id AND b.environment = $2)
           AND ($2 <> 'production' OR event_type IN ('catalog.version.updated','oauth.authorization.revoked'))
           AND (status = 'pending' OR (status = 'failed' AND updated_at <= now() - make_interval(mins => attempts)))
         ORDER BY occurred_at, created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED`,
        [MAX_ATTEMPTS, squareEnvironment()]
      )
      if (!row) return null
      await tx.query("SAVEPOINT square_apply")
      let result: Outcome | { status: "failed"; reason: string }
      try {
        result = await applyEvent(tx, ports, row, options.pos ?? null)
        await tx.query("RELEASE SAVEPOINT square_apply")
      } catch (error) {
        await tx.query("ROLLBACK TO SAVEPOINT square_apply")
        result = { status: "failed", reason: errorCode(error) }
      }
      await tx.query(
        `UPDATE square_inbox_event SET status = $2, status_reason = $3, attempts = attempts + 1,
           processed_at = CASE WHEN $2 = 'failed' THEN processed_at ELSE now() END, updated_at = now() WHERE id = $1`,
        [row.id, result.status, result.reason ?? null]
      )
      return result.status
    })
    if (!outcome) break
    summary[outcome]++
  }
  return summary
}

function errorCode(error: unknown): string {
  // Stored for staff; never a provider body or a stack.
  if (error instanceof SquareSyncError) return error.code
  const name = (error as { name?: string })?.name
  return name === "ZodError" ? "malformed_event" : "handler_error"
}

async function applyEvent(db: SyncDb, ports: MedusaPorts, row: InboxRow, pos: PosDeps | null): Promise<Outcome> {
  if (!row.binding_id) return { status: "ignored", reason: "no_active_binding" }
  const binding = await activeBinding(db, row.binding_id, "share")
  if (!binding || binding.merchant_id !== row.merchant_id) return { status: "ignored", reason: "binding_disconnected" }
  const event = readSyncEvent(row.payload)
  switch (event.kind) {
    case "inventory_counts":
      return applyCounts(db, ports, binding, row.event_id, event.counts)
    case "order":
      return (await upsertOrder(db, binding.id, event.order)) ? { status: "processed" } : { status: "processed", reason: "stale_version" }
    case "payment":
      return applyPayment(db, binding, event.payment)
    case "refund":
      return applyRefund(db, binding, event.refund)
    case "customer":
      return (await upsertCustomer(db, ports, binding.id, event.customer, event.deleted))
        ? { status: "processed" }
        : { status: "processed", reason: "stale_version" }
    // Terminal webhooks name the object only; pos.ts reads it back from Square (when a client is registered) before settling anything.
    case "terminal_checkout":
      return applyTerminalCheckoutEvent(db, pos, binding.id, event.checkout.id)
    case "terminal_refund":
      return applyTerminalRefundEvent(db, pos, binding.id, event.refund.id)
    case "catalog_changed":
      await db.query(
        `UPDATE square_binding SET catalog_stale_at = GREATEST(COALESCE(catalog_stale_at, $2), $2), updated_at = now() WHERE id = $1`,
        [binding.id, row.occurred_at]
      )
      return { status: "processed" }
    case "authorization_revoked":
      await disconnectBinding(db, binding.id)
      return { status: "processed", reason: "binding_disconnected" }
    default:
      return { status: "ignored", reason: "unsupported_type" }
  }
}

/** A Square quantity this sync can apply to Medusa: a whole, non-negative number. */
export function stockQuantity(quantity: string): number | null {
  return /^\d+$/.test(quantity) && Number.isSafeInteger(Number(quantity)) ? Number(quantity) : null
}

async function applyCounts(db: SyncDb, ports: MedusaPorts, binding: Binding, eventId: string, counts: InventoryCount[]): Promise<Outcome> {
  let conflicts = 0
  let applied = 0
  for (const count of counts) {
    if (count.state !== "IN_STOCK") continue
    const [location] = await db.query<{ stock_location_id: string; inventory_direction: Direction }>(
      `SELECT stock_location_id, inventory_direction FROM square_location_map WHERE binding_id = $1 AND square_location_id = $2 AND deleted_at IS NULL`,
      [binding.id, count.location_id]
    )
    // Only Square-owned locations take Square counts; a Medusa-owned one would echo its own pushes back.
    if (!location || location.inventory_direction !== "square_to_medusa") continue
    const [variation] = await db.query<{ inventory_item_id: string | null }>(
      `SELECT inventory_item_id FROM square_variation_map WHERE binding_id = $1 AND square_variation_id = $2 AND deleted_at IS NULL`,
      [binding.id, count.catalog_object_id]
    )
    if (!variation?.inventory_item_id) {
      await openConflict(db, binding.id, "unmapped_variation", count.catalog_object_id, { location_id: count.location_id })
      conflicts++
      continue
    }
    const quantity = stockQuantity(count.quantity)
    if (quantity === null) {
      await openConflict(db, binding.id, "invalid_quantity", `${count.catalog_object_id}@${count.location_id}`, { quantity: count.quantity })
      conflicts++
      continue
    }
    const advanced = await db.query(
      `INSERT INTO square_stock_watermark (id, binding_id, square_variation_id, square_location_id, calculated_at, quantity, event_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (binding_id, square_variation_id, square_location_id) WHERE deleted_at IS NULL
       DO UPDATE SET calculated_at = EXCLUDED.calculated_at, quantity = EXCLUDED.quantity, event_id = EXCLUDED.event_id, updated_at = now()
       WHERE square_stock_watermark.calculated_at < EXCLUDED.calculated_at
       RETURNING id`,
      [newId("sqstk"), binding.id, count.catalog_object_id, count.location_id, new Date(count.calculated_at), count.quantity, eventId]
    )
    // The watermark row stays locked until commit, so a concurrent newer count waits for this write.
    if (advanced.length) {
      await ports.setStockedQuantity(variation.inventory_item_id, location.stock_location_id, quantity)
      applied++
    }
  }
  if (conflicts) return { status: "conflict", reason: `${conflicts}_unapplied_counts` }
  return applied ? { status: "processed" } : { status: "processed", reason: "no_newer_counts" }
}

async function upsertOrder(
  db: SyncDb,
  bindingId: string,
  order: OrderRef & { square_customer_id?: string | null; total_minor?: number | null; tax_minor?: number | null; discount_minor?: number | null; currency?: string | null }
): Promise<boolean> {
  const rows = await db.query(
    `INSERT INTO square_external_order (id, binding_id, square_order_id, square_version, location_id, state, square_customer_id, total_minor, currency, tax_minor, discount_minor)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (binding_id, square_order_id) WHERE deleted_at IS NULL
     DO UPDATE SET square_version = EXCLUDED.square_version, state = EXCLUDED.state,
       location_id = COALESCE(EXCLUDED.location_id, square_external_order.location_id),
       square_customer_id = COALESCE(EXCLUDED.square_customer_id, square_external_order.square_customer_id),
       total_minor = COALESCE(EXCLUDED.total_minor, square_external_order.total_minor),
       tax_minor = COALESCE(EXCLUDED.tax_minor, square_external_order.tax_minor),
       discount_minor = COALESCE(EXCLUDED.discount_minor, square_external_order.discount_minor),
       currency = COALESCE(EXCLUDED.currency, square_external_order.currency), updated_at = now()
     WHERE square_external_order.square_version::numeric < EXCLUDED.square_version::numeric
        OR (square_external_order.square_version::numeric = EXCLUDED.square_version::numeric
            AND square_external_order.total_minor IS NULL AND EXCLUDED.total_minor IS NOT NULL)
     RETURNING id`,
    [
      newId("sqord"),
      bindingId,
      order.order_id,
      String(order.version),
      order.location_id ?? null,
      order.state,
      order.square_customer_id ?? null,
      order.total_minor ?? null,
      order.currency ?? null,
      order.tax_minor ?? null,
      order.discount_minor ?? null,
    ]
  )
  return rows.length > 0
}

type PaymentRow = { payment_id: string; square_order_id: string; amount_minor: number; currency: string; status: string; source_updated_at: Date }

async function applyPayment(db: SyncDb, binding: Binding, payment: SquarePayment): Promise<Outcome> {
  const inserted = await db.query(
    `INSERT INTO square_external_payment (id, binding_id, payment_id, square_order_id, location_id, amount_minor, currency, status, source_updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (binding_id, payment_id) WHERE deleted_at IS NULL DO NOTHING RETURNING id`,
    [
      newId("sqpay"),
      binding.id,
      payment.id,
      payment.order_id,
      payment.location_id ?? null,
      payment.amount_money.amount,
      payment.amount_money.currency,
      payment.status,
      new Date(payment.updated_at),
    ]
  )
  if (inserted.length) return { status: "processed" }
  const existing = must((await db.query<PaymentRow>(
    `SELECT payment_id, square_order_id, amount_minor, currency, status, source_updated_at FROM square_external_payment
     WHERE binding_id = $1 AND payment_id = $2 AND deleted_at IS NULL FOR UPDATE`,
    [binding.id, payment.id]
  ))[0])
  const record = (p: { payment_id: string; square_order_id: string; currency: string; amount_minor: number }) => ({
    merchantId: binding.merchant_id,
    provider: "square" as const,
    paymentId: p.payment_id,
    orderId: p.square_order_id,
    currency: p.currency,
    amountMinor: p.amount_minor,
  })
  const match = matchExternalPayment(
    record(existing),
    record({ payment_id: payment.id, square_order_id: payment.order_id, currency: payment.amount_money.currency, amount_minor: payment.amount_money.amount })
  )
  if (match !== "duplicate") {
    // Same payment id, different order, amount or currency: keep the first record and ask staff.
    await openConflict(db, binding.id, "payment_mismatch", payment.id, {
      recorded: { order_id: existing.square_order_id, amount_minor: existing.amount_minor, currency: existing.currency },
      received: { order_id: payment.order_id, amount_minor: payment.amount_money.amount, currency: payment.amount_money.currency },
    })
    return { status: "conflict", reason: "payment_mismatch" }
  }
  const updated = await db.query(
    `UPDATE square_external_payment SET status = $3, source_updated_at = $4, updated_at = now()
     WHERE binding_id = $1 AND payment_id = $2 AND source_updated_at < $4 RETURNING id`,
    [binding.id, payment.id, payment.status, new Date(payment.updated_at)]
  )
  return updated.length ? { status: "processed" } : { status: "processed", reason: "stale_version" }
}

async function applyRefund(db: SyncDb, binding: Binding, refund: SquareRefund): Promise<Outcome> {
  const [payment] = await db.query<{ square_order_id: string }>(
    `SELECT square_order_id FROM square_external_payment WHERE binding_id = $1 AND payment_id = $2 AND deleted_at IS NULL`,
    [binding.id, refund.payment_id]
  )
  const orderId = refund.order_id ?? payment?.square_order_id ?? null
  const inserted = await db.query(
    `INSERT INTO square_external_refund (id, binding_id, refund_id, payment_id, square_order_id, amount_minor, currency, status, source_updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (binding_id, refund_id) WHERE deleted_at IS NULL DO NOTHING RETURNING id`,
    [newId("sqref"), binding.id, refund.id, refund.payment_id, orderId, refund.amount_money.amount, refund.amount_money.currency, refund.status, new Date(refund.updated_at)]
  )
  if (inserted.length) return { status: "processed" }
  const existing = must((await db.query<{ payment_id: string; amount_minor: number; currency: string }>(
    `SELECT payment_id, amount_minor, currency FROM square_external_refund WHERE binding_id = $1 AND refund_id = $2 AND deleted_at IS NULL FOR UPDATE`,
    [binding.id, refund.id]
  ))[0])
  if (existing.payment_id !== refund.payment_id || existing.amount_minor !== refund.amount_money.amount || existing.currency !== refund.amount_money.currency) {
    await openConflict(db, binding.id, "refund_mismatch", refund.id, {
      recorded: existing,
      received: { payment_id: refund.payment_id, amount_minor: refund.amount_money.amount, currency: refund.amount_money.currency },
    })
    return { status: "conflict", reason: "refund_mismatch" }
  }
  const updated = await db.query(
    `UPDATE square_external_refund SET status = $3, source_updated_at = $4, square_order_id = COALESCE(square_order_id, $5), updated_at = now()
     WHERE binding_id = $1 AND refund_id = $2 AND source_updated_at < $4 RETURNING id`,
    [binding.id, refund.id, refund.status, new Date(refund.updated_at), orderId]
  )
  return updated.length ? { status: "processed" } : { status: "processed", reason: "stale_version" }
}

export const emailHash = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex")

async function upsertCustomer(
  db: SyncDb,
  ports: MedusaPorts,
  bindingId: string,
  customer: { id: string; version?: number; email_address?: string },
  deleted: boolean
): Promise<boolean> {
  const version = String(customer.version ?? 0)
  const email = deleted ? undefined : customer.email_address?.trim() || undefined
  const customerId = email ? await ports.findCustomerIdByEmail(email) : null
  const rows = await db.query(
    `INSERT INTO square_customer_map (id, binding_id, square_customer_id, square_version, email_hash, customer_id, square_deleted)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (binding_id, square_customer_id) WHERE deleted_at IS NULL
     DO UPDATE SET square_version = EXCLUDED.square_version, email_hash = EXCLUDED.email_hash,
       customer_id = EXCLUDED.customer_id, square_deleted = EXCLUDED.square_deleted, updated_at = now()
     WHERE NOT square_customer_map.square_deleted
       AND (square_customer_map.square_version::numeric < EXCLUDED.square_version::numeric
            OR (EXCLUDED.square_deleted AND square_customer_map.square_version::numeric <= EXCLUDED.square_version::numeric)
            OR (EXCLUDED.square_deleted AND EXCLUDED.square_version = '0'))
     RETURNING id`,
    [newId("sqcus"), bindingId, customer.id, version, email ? emailHash(email) : null, customerId, deleted]
  )
  return rows.length > 0
}

// ---------------------------------------------------------------- outbox (Medusa -> Square)

export type SoldLine = { lineId: string; inventoryItemId: string; stockLocationId: string; quantity: number }

/**
 * Queues a Square adjustment (IN_STOCK -> SOLD) for each line Medusa sold at a
 * synced location. At a Medusa-owned location this is how Square learns the
 * sale. At a Square-owned location it is how the sale reaches the owner: the
 * next Square count then carries it back as an absolute number, and Medusa's
 * own decrement is overwritten by that count rather than added to it, so the
 * sale is counted once. The key is per binding, order and line, so a
 * redelivered order.placed event cannot queue the sale twice.
 */
export async function enqueueSale(db: SyncDb, input: { orderId: string; lines: SoldLine[]; occurredAt?: Date }) {
  const result = { enqueued: 0, duplicate: 0, unmapped: 0 }
  const occurredAt = (input.occurredAt ?? new Date()).toISOString()
  for (const line of input.lines) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) continue
    const [target] = await db.query<{ binding_id: string; square_location_id: string; square_variation_id: string | null }>(
      `SELECT l.binding_id, l.square_location_id, v.square_variation_id
       FROM square_location_map l
       JOIN square_binding b ON b.id = l.binding_id AND b.state = 'active' AND b.deleted_at IS NULL
       LEFT JOIN square_variation_map v ON v.binding_id = l.binding_id AND v.inventory_item_id = $2 AND v.deleted_at IS NULL
       WHERE l.stock_location_id = $1 AND l.inventory_direction <> 'none' AND l.deleted_at IS NULL`,
      [line.stockLocationId, line.inventoryItemId]
    )
    if (!target) continue
    if (!target.square_variation_id) {
      await openConflict(db, target.binding_id, "unmapped_inventory_item", line.inventoryItemId, { order_id: input.orderId })
      result.unmapped++
      continue
    }
    const key = `medusa-sale:${target.binding_id}:${input.orderId}:${line.lineId}`
    const rows = await db.query(
      `INSERT INTO square_outbox (id, binding_id, kind, idempotency_key, payload, status, attempts)
       VALUES ($1, $2, 'inventory_adjustment', $3, $4::jsonb, 'pending', 0)
       ON CONFLICT (idempotency_key) WHERE deleted_at IS NULL DO NOTHING RETURNING id`,
      [
        newId("sqout"),
        target.binding_id,
        key.length > 128 ? `medusa-sale:${createHash("sha256").update(key).digest("hex")}` : key,
        JSON.stringify({
          catalog_object_id: target.square_variation_id,
          location_id: target.square_location_id,
          quantity: String(line.quantity),
          occurred_at: occurredAt,
          from_state: "IN_STOCK",
          to_state: "SOLD",
        }),
      ]
    )
    if (rows.length) result.enqueued++
    else result.duplicate++
  }
  return result
}

/** Sends queued writes to Square. A send that fails is retried with backoff under the same idempotency key. */
export async function dispatchOutbox(db: SyncDb, api: SquareApi, options: { limit?: number; now?: Date } = {}) {
  const result = { sent: 0, failed: 0 }
  const limit = options.limit ?? 50
  for (let i = 0; i < limit; i++) {
    const now = options.now ?? new Date()
    const done = await db.tx(async (tx) => {
      const [row] = await tx.query<{ id: string; idempotency_key: string; payload: InventoryAdjustment; merchant_id: string; attempts: number }>(
        `SELECT o.id, o.idempotency_key, o.payload, o.attempts, b.merchant_id FROM square_outbox o
         JOIN square_binding b ON b.id = o.binding_id AND b.state = 'active' AND b.deleted_at IS NULL
         WHERE o.status IN ('pending', 'failed') AND o.attempts < $1 AND (o.next_attempt_at IS NULL OR o.next_attempt_at <= $2) AND o.deleted_at IS NULL
         ORDER BY o.created_at, o.id LIMIT 1 FOR UPDATE OF o SKIP LOCKED`,
        [MAX_ATTEMPTS, now]
      )
      if (!row) return null
      try {
        await api.batchChangeInventory(row.merchant_id, row.idempotency_key, [row.payload])
        await tx.query(`UPDATE square_outbox SET status = 'sent', sent_at = now(), attempts = attempts + 1, last_error = NULL, updated_at = now() WHERE id = $1`, [row.id])
        return "sent" as const
      } catch (error) {
        const code = (error as { status?: number }).status ? `http_${(error as { status: number }).status}` : "request_failed"
        const delayMinutes = 2 ** Math.min(row.attempts, 6)
        await tx.query(
          `UPDATE square_outbox SET status = 'failed', attempts = attempts + 1, last_error = $2,
             next_attempt_at = $3::timestamptz + make_interval(mins => $4), updated_at = now() WHERE id = $1`,
          [row.id, code, now, delayMinutes]
        )
        return "failed" as const
      }
    })
    if (!done) break
    result[done]++
  }
  return result
}

// ---------------------------------------------------------------- imports (Square -> Medusa)

/** Pulls the catalog and registers each variation whose SKU matches a Medusa variant. */
export async function importCatalog(db: SyncDb, api: SquareApi, ports: MedusaPorts, bindingId: string, startedAt = new Date()) {
  return db.tx(async tx => {
    await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`square-catalog:${bindingId}`])
    return importCatalogLocked(tx, api, ports, bindingId, startedAt)
  })
}

async function importCatalogLocked(db: SyncDb, api: SquareApi, ports: MedusaPorts, bindingId: string, startedAt: Date) {
  const binding = await activeBinding(db, bindingId, "update")
  if (!binding || binding.environment !== squareEnvironment()) throw new SquareSyncError("not_connected", "This Square connection is not active.")
  const settings = await getSettings(db, bindingId)
  if (settings.catalog_source === "none") throw new SquareSyncError("disabled", "Catalog sync is off for this connection.")
  if (settings.catalog_source === "medusa") throw new SquareSyncError("wrong_direction", "Medusa owns this catalog; export it to Square instead.")
  const result = { mapped: 0, unmatched: 0, deleted: 0, taken: 0, categories: 0, modifier_lists: 0 }
  const objects = await importCatalogStructure(db, api, ports, binding)
  result.categories = objects.categories
  result.modifier_lists = objects.modifierLists
  const locations = await db.query<{ square_location_id: string; sales_channel_id: string }>(
    "SELECT square_location_id, sales_channel_id FROM square_location_map WHERE binding_id = $1 AND sales_channel_id IS NOT NULL AND deleted_at IS NULL", [binding.id]
  )
  if (locations.length) {
    const seen = new Set<string>()
    let itemCursor: string | undefined
    do {
      const page = await api.listCatalogObjects(binding.merchant_id, ["ITEM"], itemCursor)
      const variationIds = page.objects.flatMap(item => item.item_data?.variations?.map(v => v.id) ?? [])
      const linked = await db.query<{ square_variation_id: string; variant_id: string }>(
        "SELECT square_variation_id, variant_id FROM square_variation_map WHERE binding_id = $1 AND square_variation_id = ANY($2::text[]) AND deleted_at IS NULL",
        [binding.id, variationIds]
      )
      const mapped = new Map(linked.map(row => [row.square_variation_id, row.variant_id]))
      for (const item of page.objects) {
        if (!item.is_deleted) seen.add(item.id)
        for (const mapping of await ports.syncItem(binding, item, locations, mapped, objects)) {
          if (!await registerVariation(db, binding.id, mapping)) await openConflict(db, binding.id, "variant_already_mapped", mapping.squareVariationId, { variant_id: mapping.variantId })
        }
      }
      itemCursor = page.cursor
    } while (itemCursor)
    await ports.hideMissingItems(binding, seen)
  }
  let cursor: string | undefined
  do {
    const page = await api.listCatalogVariations(binding.merchant_id, cursor)
    const live = page.objects.filter((o) => !o.is_deleted)
    const bySku = await ports.findVariantsBySku([...new Set(live.map((o) => o.item_variation_data?.sku).filter((s): s is string => Boolean(s)))], locations.map(l => l.sales_channel_id))
    for (const object of page.objects) {
      if (object.is_deleted) {
        const [mapped] = await db.query(`SELECT id FROM square_variation_map WHERE binding_id = $1 AND square_variation_id = $2 AND deleted_at IS NULL`, [binding.id, object.id])
        if (mapped) {
          await openConflict(db, binding.id, "variation_deleted", object.id, { version: String(object.version) })
          result.deleted++
        }
        continue
      }
      const sku = object.item_variation_data?.sku
      const match = sku ? bySku.get(sku) : undefined
      if (!match) {
        const [manual] = await db.query(`SELECT id FROM square_variation_map WHERE binding_id = $1 AND square_variation_id = $2 AND deleted_at IS NULL`, [binding.id, object.id])
        if (!manual) {
          await openConflict(db, binding.id, "unmapped_variation", object.id, { sku: sku ?? null })
          result.unmatched++
        }
        continue
      }
      const ok = await registerVariation(db, binding.id, {
        squareItemId: object.item_variation_data?.item_id ?? object.id,
        squareVariationId: object.id,
        squareVersion: String(object.version),
        sku,
        variantId: match.variantId,
        inventoryItemId: match.inventoryItemId,
        source: "sku_match",
      })
      if (ok) result.mapped++
      else {
        await openConflict(db, binding.id, "variant_already_mapped", object.id, { variant_id: match.variantId })
        result.taken++
      }
    }
    cursor = page.cursor
  } while (cursor)
  await db.query(`UPDATE square_binding SET catalog_stale_at = NULL, updated_at = now() WHERE id = $1 AND catalog_stale_at <= $2`, [binding.id, startedAt])
  return result
}

export async function importCustomers(db: SyncDb, api: SquareApi, ports: MedusaPorts, bindingId: string) {
  const binding = await activeBinding(db, bindingId)
  if (!binding) throw new SquareSyncError("not_connected", "This Square connection is not active.")
  if ((await getSettings(db, bindingId)).customers === "none") throw new SquareSyncError("disabled", "Customer import is off for this connection.")
  let cursor: string | undefined
  let linked = 0
  let seen = 0
  do {
    const page = await api.listCustomers(binding.merchant_id, cursor)
    for (const c of page.customers) {
      seen++
      if (await upsertCustomer(db, ports, binding.id, c, false)) linked++
    }
    cursor = page.cursor
  } while (cursor)
  return { seen, updated: linked }
}

/** Imports POS orders at the selected locations as records. Never charges, never moves stock. */
export async function importOrders(db: SyncDb, api: SquareApi, bindingId: string) {
  const binding = await activeBinding(db, bindingId)
  if (!binding) throw new SquareSyncError("not_connected", "This Square connection is not active.")
  if ((await getSettings(db, bindingId)).orders === "none") throw new SquareSyncError("disabled", "Order import is off for this connection.")
  const locations = await db.query<{ square_location_id: string }>(
    `SELECT square_location_id FROM square_location_map WHERE binding_id = $1 AND deleted_at IS NULL ORDER BY square_location_id`,
    [binding.id]
  )
  if (!locations.length) return { seen: 0, updated: 0 }
  let cursor: string | undefined
  let seen = 0
  let updated = 0
  do {
    const page = await api.searchOrders(binding.merchant_id, locations.map((l) => l.square_location_id), cursor)
    for (const o of page.orders) {
      seen++
      if (typeof o.version !== "number" || !o.state) continue
      const ok = await upsertOrder(db, binding.id, {
        order_id: o.id,
        version: o.version,
        location_id: o.location_id,
        state: o.state,
        square_customer_id: o.customer_id ?? null,
        total_minor: o.total_money?.amount ?? null,
        // Medusa-originated POS orders carry tax as a service charge (pos.ts); Square-native ones as tax.
        tax_minor: (o.total_tax_money?.amount ?? 0) + (o.total_service_charge_money?.amount ?? 0),
        discount_minor: o.total_discount_money?.amount ?? null,
        currency: o.total_money?.currency ?? null,
      })
      if (ok) updated++
    }
    cursor = page.cursor
  } while (cursor)
  return { seen, updated }
}

// ---------------------------------------------------------------- reconciliation

export type OrderBalance = "balanced" | "unpaid" | "partially_paid" | "partially_refunded" | "refunded" | "overpaid" | "over_refunded" | "total_unknown"

/** Classifies one imported order from its total and its completed payments and refunds (minor units). */
export function classifyOrder(total: number | null, paid: number, refunded: number): OrderBalance {
  if (refunded > paid) return "over_refunded"
  if (total === null) return "total_unknown"
  if (paid === 0) return total === 0 ? "balanced" : "unpaid"
  if (paid < total) return "partially_paid"
  if (paid > total) return "overpaid"
  if (refunded === 0) return "balanced"
  return refunded === paid ? "refunded" : "partially_refunded"
}

export async function reconcile(db: SyncDb, bindingId: string) {
  const orders = await db.query<{ square_order_id: string; total_minor: number | null; currency: string | null; state: string; paid: string; refunded: string; payments: string }>(
    `SELECT o.square_order_id, o.total_minor, o.currency, o.state,
       COALESCE((SELECT sum(p.amount_minor) FROM square_external_payment p WHERE p.binding_id = o.binding_id AND p.square_order_id = o.square_order_id AND p.status = 'COMPLETED' AND p.deleted_at IS NULL), 0) AS paid,
       COALESCE((SELECT count(*) FROM square_external_payment p WHERE p.binding_id = o.binding_id AND p.square_order_id = o.square_order_id AND p.deleted_at IS NULL), 0) AS payments,
       COALESCE((SELECT sum(r.amount_minor) FROM square_external_refund r WHERE r.binding_id = o.binding_id AND r.status = 'COMPLETED' AND r.deleted_at IS NULL
         AND (r.square_order_id = o.square_order_id OR r.payment_id IN (SELECT p.payment_id FROM square_external_payment p WHERE p.binding_id = o.binding_id AND p.square_order_id = o.square_order_id))), 0) AS refunded
     FROM square_external_order o WHERE o.binding_id = $1 AND o.deleted_at IS NULL ORDER BY o.created_at DESC LIMIT 500`,
    [bindingId]
  )
  const [orphans] = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM square_external_payment p WHERE p.binding_id = $1 AND p.deleted_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM square_external_order o WHERE o.binding_id = p.binding_id AND o.square_order_id = p.square_order_id AND o.deleted_at IS NULL)`,
    [bindingId]
  )
  const rows = orders.map((o) => {
    const paid = Number(o.paid)
    const refunded = Number(o.refunded)
    return {
      square_order_id: o.square_order_id,
      state: o.state,
      currency: o.currency,
      total_minor: o.total_minor,
      paid_minor: paid,
      refunded_minor: refunded,
      payment_count: Number(o.payments),
      balance: classifyOrder(o.total_minor, paid, refunded),
    }
  })
  // Point-of-sale sales: what Medusa charged against what Square's order shows
  // (total, tax and discount), and refunds recorded on one side only.
  const pos = await db.query<{
    checkout_id: string
    square_order_id: string
    medusa_order_id: string | null
    total_minor: number
    tax_minor: number
    discount_minor: number
    refunded_minor: number
    square_total: number | null
    square_tax: number | null
    square_discount: number | null
    square_refunded: string
  }>(
    `SELECT c.id AS checkout_id, c.square_order_id, c.medusa_order_id, c.total_minor, c.tax_minor, c.discount_minor, c.refunded_minor,
       o.total_minor AS square_total, o.tax_minor AS square_tax, o.discount_minor AS square_discount,
       COALESCE((SELECT sum(r.amount_minor) FROM square_external_refund r JOIN square_pos_payment p ON p.square_payment_id = r.payment_id AND p.checkout_id = c.id
         WHERE r.binding_id = c.binding_id AND r.status = 'COMPLETED' AND r.deleted_at IS NULL), 0) AS square_refunded
     FROM square_pos_checkout c
     LEFT JOIN square_external_order o ON o.binding_id = c.binding_id AND o.square_order_id = c.square_order_id AND o.deleted_at IS NULL
     WHERE c.binding_id = $1 AND c.status IN ('completed', 'partially_refunded', 'refunded') AND c.deleted_at IS NULL
     ORDER BY c.created_at DESC LIMIT 500`,
    [bindingId]
  )
  const posMismatches = pos.flatMap((p) => {
    const problems: string[] = []
    if (!p.medusa_order_id) problems.push("no_medusa_order")
    if (p.square_total !== null && p.square_total !== p.total_minor) problems.push("total")
    if (p.square_tax !== null && p.square_tax !== p.tax_minor) problems.push("tax")
    if (p.square_discount !== null && p.square_discount !== p.discount_minor) problems.push("discount")
    if (Number(p.square_refunded) > p.refunded_minor) problems.push("refund_not_in_medusa")
    return problems.length ? [{ checkout_id: p.checkout_id, square_order_id: p.square_order_id, medusa_order_id: p.medusa_order_id, problems }] : []
  })
  const needsAttention = rows.filter((r) => ["over_refunded", "overpaid", "partially_paid"].includes(r.balance)).length + posMismatches.length
  return { orders: rows, payments_without_order: orphans?.n ?? 0, pos_mismatches: posMismatches, needs_attention: needsAttention }
}

/** Counts for the sync dashboard, for the given bindings only. */
export async function overview(db: SyncDb, bindingIds: string[]) {
  const bindings = await db.query(
    `SELECT id, organization_id, merchant_id, environment, state, connected_at, disconnected_at, catalog_stale_at, catalog_source, customers_mode, orders_mode
     FROM square_binding WHERE deleted_at IS NULL AND id = ANY($1::text[]) ORDER BY connected_at DESC LIMIT 20`,
    [bindingIds]
  )
  const count = async (table: "square_inbox_event" | "square_outbox") =>
    db.query<{ binding_id: string | null; status: string; n: number }>(
      `SELECT binding_id, status, count(*)::int AS n FROM ${table} WHERE deleted_at IS NULL AND binding_id = ANY($1::text[]) GROUP BY binding_id, status`,
      [bindingIds]
    )
  const [inbox, outbox] = await Promise.all([count("square_inbox_event"), count("square_outbox")])
  const conflicts = await db.query(
    `SELECT id, binding_id, kind, subject, detail, occurrences, updated_at FROM square_conflict WHERE status = 'open' AND deleted_at IS NULL AND binding_id = ANY($1::text[]) ORDER BY updated_at DESC LIMIT 50`,
    [bindingIds]
  )
  const recent = await db.query(
    `SELECT id, binding_id, event_type, occurred_at, status, status_reason, attempts, duplicate_count FROM square_inbox_event
     WHERE deleted_at IS NULL AND binding_id = ANY($1::text[]) ORDER BY created_at DESC LIMIT 50`,
    [bindingIds]
  )
  const locations = await db.query(
    `SELECT binding_id, square_location_id, stock_location_id, inventory_direction, region_id, sales_channel_id
     FROM square_location_map WHERE deleted_at IS NULL AND binding_id = ANY($1::text[]) ORDER BY square_location_id`,
    [bindingIds]
  )
  return { bindings, locations, inbox, outbox, conflicts, recent_events: recent }
}

// ---------------------------------------------------------------- settings

export type SyncSettings = {
  catalog_source: "medusa" | "square" | "none"
  customers: "link_by_email" | "none"
  orders: "import" | "none"
}

export async function getSettings(db: SyncDb, bindingId: string): Promise<SyncSettings> {
  const [row] = await db.query<{ catalog_source: SyncSettings["catalog_source"]; customers_mode: SyncSettings["customers"]; orders_mode: SyncSettings["orders"] }>(
    `SELECT catalog_source, customers_mode, orders_mode FROM square_binding WHERE id = $1 AND deleted_at IS NULL`,
    [bindingId]
  )
  if (!row) throw new SquareSyncError("not_connected", "This Square connection does not exist.")
  return { catalog_source: row.catalog_source, customers: row.customers_mode, orders: row.orders_mode }
}

export async function setSettings(db: SyncDb, bindingId: string, settings: SyncSettings): Promise<SyncSettings> {
  const rows = await db.query(
    `UPDATE square_binding SET catalog_stale_at = CASE WHEN catalog_source <> $2 AND $2 = 'square' THEN now() ELSE catalog_stale_at END, catalog_source = $2, customers_mode = $3, orders_mode = $4, updated_at = now()
     WHERE id = $1 AND state = 'active' AND deleted_at IS NULL RETURNING id`,
    [bindingId, settings.catalog_source, settings.customers, settings.orders]
  )
  if (!rows.length) throw new SquareSyncError("not_connected", "This Square connection is not active.")
  return settings
}

// ---------------------------------------------------------------- catalog structure

async function upsertObjectMap(
  db: SyncDb,
  bindingId: string,
  o: { kind: "item" | "category" | "modifier_list"; squareId: string; version: string; medusaId: string | null; name: string | null; detail?: Record<string, unknown> | null }
): Promise<boolean> {
  const rows = await db.query(
    `INSERT INTO square_object_map (id, binding_id, kind, square_object_id, square_version, medusa_id, name, detail)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
     ON CONFLICT (binding_id, kind, square_object_id) WHERE deleted_at IS NULL
     DO UPDATE SET square_version = EXCLUDED.square_version, medusa_id = COALESCE(EXCLUDED.medusa_id, square_object_map.medusa_id),
       name = EXCLUDED.name, detail = EXCLUDED.detail, updated_at = now()
     WHERE square_object_map.square_version::numeric <= EXCLUDED.square_version::numeric
     RETURNING id`,
    [newId("sqobj"), bindingId, o.kind, o.squareId, o.version, o.medusaId, o.name, o.detail ? JSON.stringify(o.detail) : null]
  )
  return rows.length > 0
}

/**
 * A Square-owned catalog's categories and modifier lists. Categories link to
 * existing Medusa product categories of the same name (never created);
 * modifier lists are kept for reference, since Medusa has no modifier model.
 * Older versions never overwrite newer ones.
 */
async function importCatalogStructure(db: SyncDb, api: SquareApi, ports: MedusaPorts, binding: Binding) {
  let categories = 0
  let modifierLists = 0
  const images = new Map<string, string>()
  const categoriesById = new Map<string, string>()
  let cursor: string | undefined
  do {
    const page = await api.listCatalogObjects(binding.merchant_id, ["CATEGORY", "MODIFIER_LIST", "IMAGE"], cursor)
    const names = page.objects.filter((o) => o.type === "CATEGORY" && !o.is_deleted).map((o) => o.category_data?.name ?? "").filter(Boolean)
    const byName = await ports.findCategoriesByName([...new Set(names)])
    for (const o of page.objects) {
      if (o.is_deleted) continue
      const version = String(o.version ?? 0)
      if (o.type === "CATEGORY") {
        const name = o.category_data?.name ?? null
        const medusaId = name ? byName.get(name) ?? null : null
        if (medusaId) categoriesById.set(o.id, medusaId)
        if (!medusaId) await openConflict(db, binding.id, "unmapped_category", o.id, { name })
        try {
          if (await upsertObjectMap(db, binding.id, { kind: "category", squareId: o.id, version, medusaId, name })) categories++
        } catch (error) {
          if (!isUniqueViolation(error)) throw error
          await openConflict(db, binding.id, "category_already_mapped", o.id, { name, medusa_id: medusaId })
        }
      } else if (o.type === "IMAGE" && o.image_data?.url && URL.canParse(o.image_data.url)) {
        const url = new URL(o.image_data.url)
        if (url.protocol === "https:" && !url.username && !url.password) images.set(o.id, url.href)
      } else if (o.type === "MODIFIER_LIST") {
        const modifiers = (o.modifier_list_data?.modifiers ?? []).map((m) => ({ id: m.id, name: m.modifier_data?.name ?? null, price: m.modifier_data?.price_money ?? null }))
        if (await upsertObjectMap(db, binding.id, { kind: "modifier_list", squareId: o.id, version, medusaId: null, name: o.modifier_list_data?.name ?? null, detail: { modifiers } })) {
          modifierLists++
        }
      }
    }
    cursor = page.cursor
  } while (cursor)
  return { categories, modifierLists, images, categoriesById }
}

/**
 * Pushes a Medusa-owned catalog to Square: categories, products as items and
 * variants as item variations, with the price in the binding's currency.
 * New objects go up with temporary ids and come back mapped; existing ones
 * carry the version Square last returned, so Square refuses an edit made
 * from stale data (VERSION_MISMATCH) and the run records a conflict instead
 * of overwriting. The idempotency key is a hash of the batch, so a retried
 * run with nothing changed sends the same request.
 */
export async function exportCatalog(db: SyncDb, api: SquareApi, ports: MedusaPorts, bindingId: string, currency: string) {
  const binding = await activeBinding(db, bindingId)
  if (!binding) throw new SquareSyncError("not_connected", "This Square connection is not active.")
  if ((await getSettings(db, bindingId)).catalog_source !== "medusa") throw new SquareSyncError("wrong_direction", "Square owns this catalog; import it instead.")
  const result = { items: 0, variations: 0, categories: 0, conflicts: 0, skipped_without_price: 0 }
  const pageSize = 25
  for (let offset = 0; ; offset += pageSize) {
    const products = await ports.listProductsForExport({ offset, limit: pageSize })
    if (!products.length) break
    const known = await db.query<{ kind: string; medusa_id: string; square_object_id: string; square_version: string }>(
      `SELECT kind, medusa_id, square_object_id, square_version FROM square_object_map WHERE binding_id = $1 AND medusa_id IS NOT NULL AND deleted_at IS NULL`,
      [binding.id]
    )
    const knownVariations = await db.query<{ variant_id: string; square_variation_id: string; square_version: string; square_item_id: string }>(
      `SELECT variant_id, square_variation_id, square_version, square_item_id FROM square_variation_map WHERE binding_id = $1 AND deleted_at IS NULL`,
      [binding.id]
    )
    const objectFor = (kind: string, medusaId: string) => known.find((k) => k.kind === kind && k.medusa_id === medusaId)
    const objects: CatalogUpsertObject[] = []
    const categoryIds = new Map<string, string>()
    for (const c of new Map(products.flatMap((p) => p.categories.map((cat) => [cat.id, cat] as const))).values()) {
      const existing = objectFor("category", c.id)
      const id = existing?.square_object_id ?? `#cat-${c.id}`
      categoryIds.set(c.id, id)
      objects.push({ type: "CATEGORY", id, ...(existing ? { version: Number(existing.square_version) } : {}), category_data: { name: c.name } })
    }
    for (const p of products) {
      const existing = objectFor("item", p.id)
      const itemId = existing?.square_object_id ?? `#item-${p.id}`
      const variations: CatalogUpsertObject[] = []
      for (const v of p.variants) {
        const price = v.prices.find((pr) => pr.currency === currency.toUpperCase())
        if (!price) {
          result.skipped_without_price++
          continue
        }
        const mapped = knownVariations.find((k) => k.variant_id === v.id)
        variations.push({
          type: "ITEM_VARIATION",
          id: mapped?.square_variation_id ?? `#var-${v.id}`,
          ...(mapped ? { version: Number(mapped.square_version) } : {}),
          item_variation_data: {
            item_id: itemId,
            name: v.title ?? p.title,
            ...(v.sku ? { sku: v.sku } : {}),
            pricing_type: "FIXED_PRICING",
            price_money: { amount: toMinorUnits(price.amount, price.currency), currency: price.currency },
            track_inventory: true,
          },
        })
      }
      if (!variations.length) continue
      objects.push({
        type: "ITEM",
        id: itemId,
        ...(existing ? { version: Number(existing.square_version) } : {}),
        present_at_all_locations: true,
        item_data: {
          name: p.title,
          ...(p.description ? { description: p.description.slice(0, 4096) } : {}),
          categories: p.categories.flatMap((c) => (categoryIds.get(c.id) ? [{ id: categoryIds.get(c.id)! }] : [])),
          variations,
        },
      })
    }
    if (!objects.length) continue
    const key = createHash("sha256").update(`${binding.id}|${JSON.stringify(objects)}`).digest("hex").slice(0, 64)
    let response: Awaited<ReturnType<SquareApi["batchUpsertCatalog"]>>
    try {
      response = await api.batchUpsertCatalog(binding.merchant_id, key, objects)
    } catch (error) {
      const code = (error as { code?: string }).code
      if (code === "VERSION_MISMATCH" || code === "CONFLICT") {
        await openConflict(db, binding.id, "catalog_version_mismatch", `page-${offset}`, { products: products.map((p) => p.id) })
        result.conflicts++
        continue
      }
      throw error
    }
    const realId = (temp: string) => response.id_mappings.find((m) => m.client_object_id === temp)?.object_id ?? temp
    const versionOf = (id: string) => {
      for (const o of response.objects) {
        if (o.id === id) return String(o.version ?? 0)
        for (const v of o.item_data?.variations ?? []) if (v.id === id) return String(v.version)
      }
      return "0"
    }
    for (const [medusaId, temp] of categoryIds) {
      const id = realId(temp)
      await upsertObjectMap(db, binding.id, { kind: "category", squareId: id, version: versionOf(id), medusaId, name: null })
      result.categories++
    }
    for (const p of products) {
      const itemTemp = objectFor("item", p.id)?.square_object_id ?? `#item-${p.id}`
      const itemId = realId(itemTemp)
      if (itemId.startsWith("#")) continue
      await upsertObjectMap(db, binding.id, { kind: "item", squareId: itemId, version: versionOf(itemId), medusaId: p.id, name: p.title })
      result.items++
      for (const v of p.variants) {
        const mapped = knownVariations.find((k) => k.variant_id === v.id)
        const varId = realId(mapped?.square_variation_id ?? `#var-${v.id}`)
        if (varId.startsWith("#")) continue
        const inventory = await ports.findVariantsBySku(v.sku ? [v.sku] : [])
        await db.query(
          `INSERT INTO square_variation_map (id, binding_id, square_item_id, square_variation_id, square_version, sku, variant_id, inventory_item_id, source)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'medusa_export')
           ON CONFLICT (binding_id, variant_id) WHERE deleted_at IS NULL
           DO UPDATE SET square_version = EXCLUDED.square_version, square_variation_id = EXCLUDED.square_variation_id, square_item_id = EXCLUDED.square_item_id, updated_at = now()`,
          [newId("sqvar"), binding.id, itemId, varId, versionOf(varId), v.sku, v.id, v.sku ? inventory.get(v.sku)?.inventoryItemId ?? null : null]
        )
        result.variations++
      }
    }
    if (products.length < pageSize) break
  }
  return result
}

/** Minor units for a Medusa major-unit amount (Medusa v2 stores 34.95, Square wants 3495). */
export function toMinorUnits(major: number, currency: string): number {
  const digits = ZERO_DECIMAL.has(currency.toUpperCase()) ? 0 : THREE_DECIMAL.has(currency.toUpperCase()) ? 3 : 2
  const value = Math.round(major * 10 ** digits)
  if (!Number.isSafeInteger(value)) throw new SquareSyncError("invalid_amount", "An amount is out of range.")
  return value
}
// The same lists as packages/commerce/src/money.ts (Stripe's, which Medusa's Stripe provider uses).
const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"])
const THREE_DECIMAL = new Set(["BHD", "JOD", "KWD", "OMR", "TND"])

// ---------------------------------------------------------------- inventory drift

/**
 * Compares Square's last applied count with Medusa's stocked quantity at each
 * Square-owned location. A difference means a Medusa-side change has not
 * reached Square yet (queued in the outbox) or a write failed; the rows name
 * which, so staff can retry or recount.
 */
export async function inventoryDrift(db: SyncDb, ports: MedusaPorts, bindingId: string) {
  const rows = await db.query<{ square_variation_id: string; square_location_id: string; quantity: string; inventory_item_id: string | null; stock_location_id: string }>(
    `SELECT w.square_variation_id, w.square_location_id, w.quantity, v.inventory_item_id, l.stock_location_id
     FROM square_stock_watermark w
     JOIN square_location_map l ON l.binding_id = w.binding_id AND l.square_location_id = w.square_location_id AND l.deleted_at IS NULL AND l.inventory_direction = 'square_to_medusa'
     JOIN square_variation_map v ON v.binding_id = w.binding_id AND v.square_variation_id = w.square_variation_id AND v.deleted_at IS NULL
     WHERE w.binding_id = $1 AND w.deleted_at IS NULL LIMIT 1000`,
    [bindingId]
  )
  const withItem = rows.filter((r): r is typeof r & { inventory_item_id: string } => Boolean(r.inventory_item_id))
  const stocked = await ports.getStockedQuantities(withItem.map((r) => ({ inventoryItemId: r.inventory_item_id, stockLocationId: r.stock_location_id })))
  const [pending] = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM square_outbox WHERE binding_id = $1 AND status IN ('pending', 'failed') AND deleted_at IS NULL`,
    [bindingId]
  )
  const drift = withItem.flatMap((r) => {
    const medusa = stocked.get(`${r.inventory_item_id}@${r.stock_location_id}`)
    const square = Number(r.quantity)
    return medusa === undefined || medusa !== square ? [{ square_variation_id: r.square_variation_id, square_location_id: r.square_location_id, square_quantity: square, medusa_quantity: medusa ?? null }] : []
  })
  return { drift, queued_writes: pending?.n ?? 0 }
}

// ---------------------------------------------------------------- outbox retry

/** Puts a failed or cancelled outbox row back in the queue now. Its idempotency key is unchanged, so Square applies it once. */
export async function retryOutbox(db: SyncDb, outboxId: string): Promise<boolean> {
  const rows = await db.query(
    `UPDATE square_outbox o SET status = 'pending', attempts = 0, next_attempt_at = NULL, last_error = NULL, updated_at = now()
     FROM square_binding b
     WHERE o.id = $1 AND b.id = o.binding_id AND b.state = 'active' AND o.status IN ('failed', 'cancelled') AND o.deleted_at IS NULL RETURNING o.id`,
    [outboxId]
  )
  return rows.length > 0
}

// ---------------------------------------------------------------- lists for the admin

const LISTS = {
  variations: { table: "square_variation_map", columns: "id, binding_id, square_item_id, square_variation_id, square_version, sku, variant_id, inventory_item_id, source, updated_at", status: null },
  customers: { table: "square_customer_map", columns: "id, binding_id, square_customer_id, square_version, customer_id, square_deleted, updated_at", status: null },
  orders: {
    table: "square_external_order",
    columns: "id, binding_id, square_order_id, square_version, location_id, state, total_minor, tax_minor, discount_minor, currency, medusa_order_id, updated_at",
    status: "state",
  },
  inbox: { table: "square_inbox_event", columns: "id, binding_id, event_id, event_type, occurred_at, status, status_reason, attempts, duplicate_count, updated_at", status: "status" },
  outbox: { table: "square_outbox", columns: "id, binding_id, kind, status, attempts, last_error, next_attempt_at, sent_at, updated_at", status: "status" },
  conflicts: { table: "square_conflict", columns: "id, binding_id, kind, subject, detail, status, occurrences, updated_at", status: "status" },
  audit: { table: "square_audit_event", columns: "id, binding_id, actor, action, subject, detail, created_at", status: null },
  objects: { table: "square_object_map", columns: "id, binding_id, kind, square_object_id, square_version, medusa_id, name, detail, updated_at", status: "kind" },
} as const
export type SyncListName = keyof typeof LISTS

/** One page of a sync list, newest first, optionally for one binding and one status. The table and columns come from the fixed map above. */
export async function listSync(db: SyncDb, name: SyncListName, options: { bindingIds: string[]; status?: string; limit: number; offset: number }) {
  const list = LISTS[name]
  const order = name === "audit" ? "created_at" : "updated_at"
  const rows = await db.query<Record<string, unknown> & { total_count: string }>(
    `SELECT ${list.columns}, count(*) OVER () AS total_count FROM ${list.table}
     WHERE deleted_at IS NULL AND binding_id = ANY($1::text[]) ${list.status ? `AND ($2::text IS NULL OR ${list.status} = $2)` : "AND ($2::text IS NULL OR TRUE)"}
     ORDER BY ${order} DESC, id DESC LIMIT $3 OFFSET $4`,
    [options.bindingIds, list.status ? options.status ?? null : null, options.limit, options.offset]
  )
  const count = Number(rows[0]?.total_count ?? 0)
  return { rows: rows.map(({ total_count: _total, ...row }) => row), count, limit: options.limit, offset: options.offset }
}
