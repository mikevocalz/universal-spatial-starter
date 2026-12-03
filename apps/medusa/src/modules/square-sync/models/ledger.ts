import { model } from "@medusajs/framework/utils"

// Square POS <-> Medusa synchronization ledger (docs/evidence/MEDUSA-COMPLETE-SQUARE-POS-SYNC).
// Every row belongs to one merchant binding, so a disconnected binding's
// mappings, events and queued writes can never reach a later one. Square
// versions are int64 and are stored as decimal text, compared as numeric in SQL.
// The sync engine (../engine.ts) writes these tables with SQL so that each
// idempotency rule is one unique index and one ON CONFLICT clause.

/** One Square merchant (Sandbox) authorized for one organization, as Payload's Square host recorded it. */
export const SquareBinding = model
  .define("square_binding", {
    id: model.id({ prefix: "sqbind" }).primaryKey(),
    organization_id: model.text(),
    merchant_id: model.text(),
    environment: model.enum(["sandbox"]),
    state: model.enum(["active", "disconnected"]),
    connected_at: model.dateTime(),
    disconnected_at: model.dateTime().nullable(),
    /** Set by catalog.version.updated; cleared by a completed catalog import. */
    catalog_stale_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["merchant_id"], unique: true, where: "state = 'active' AND deleted_at IS NULL" },
    { on: ["organization_id"], unique: true, where: "state = 'active' AND deleted_at IS NULL" },
  ])

/** A Square location the merchant selected as a stock location, and which side owns its stock. */
export const SquareLocationMap = model
  .define("square_location_map", {
    id: model.id({ prefix: "sqloc" }).primaryKey(),
    binding_id: model.text(),
    square_location_id: model.text(),
    stock_location_id: model.text(),
    inventory_direction: model.enum(["square_to_medusa", "medusa_to_square", "none"]),
  })
  .indexes([
    { on: ["binding_id", "square_location_id"], unique: true },
    // A Medusa stock location follows at most one Square location, so one sale is never pushed twice.
    { on: ["stock_location_id"], unique: true },
  ])

/** A Square item variation registered to one Medusa variant and its inventory item. */
export const SquareVariationMap = model
  .define("square_variation_map", {
    id: model.id({ prefix: "sqvar" }).primaryKey(),
    binding_id: model.text(),
    square_item_id: model.text(),
    square_variation_id: model.text(),
    square_version: model.text(),
    sku: model.text().nullable(),
    variant_id: model.text(),
    inventory_item_id: model.text().nullable(),
    source: model.enum(["sku_match", "manual"]),
  })
  .indexes([
    { on: ["binding_id", "square_variation_id"], unique: true },
    { on: ["binding_id", "variant_id"], unique: true },
    { on: ["binding_id", "inventory_item_id"] },
  ])

/** Durable webhook inbox: one row per Square event id, however often Square delivers it. */
export const SquareInboxEvent = model
  .define("square_inbox_event", {
    id: model.id({ prefix: "sqin" }).primaryKey(),
    binding_id: model.text().nullable(),
    merchant_id: model.text(),
    event_id: model.text(),
    event_type: model.text(),
    occurred_at: model.dateTime(),
    payload: model.json(),
    status: model.enum(["pending", "processed", "ignored", "conflict", "failed"]),
    status_reason: model.text().nullable(),
    attempts: model.number().default(0),
    duplicate_count: model.number().default(0),
    processed_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["merchant_id", "event_id"], unique: true },
    { on: ["status", "occurred_at"] },
  ])

/** Newest Square inventory count applied per variation and location: older counts never overwrite it. */
export const SquareStockWatermark = model
  .define("square_stock_watermark", {
    id: model.id({ prefix: "sqstk" }).primaryKey(),
    binding_id: model.text(),
    square_variation_id: model.text(),
    square_location_id: model.text(),
    calculated_at: model.dateTime(),
    quantity: model.text(),
    event_id: model.text(),
  })
  .indexes([{ on: ["binding_id", "square_variation_id", "square_location_id"], unique: true }])

/** Durable outbox of writes to Square, each with the idempotency key Square deduplicates on. */
export const SquareOutbox = model
  .define("square_outbox", {
    id: model.id({ prefix: "sqout" }).primaryKey(),
    binding_id: model.text(),
    kind: model.enum(["inventory_adjustment"]),
    idempotency_key: model.text(),
    payload: model.json(),
    status: model.enum(["pending", "sent", "failed", "cancelled"]),
    attempts: model.number().default(0),
    last_error: model.text().nullable(),
    next_attempt_at: model.dateTime().nullable(),
    sent_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["idempotency_key"], unique: true },
    { on: ["status", "next_attempt_at"] },
  ])

/** A POS order imported for reporting and reconciliation. It is never charged again and never moves stock. */
export const SquareExternalOrder = model
  .define("square_external_order", {
    id: model.id({ prefix: "sqord" }).primaryKey(),
    binding_id: model.text(),
    square_order_id: model.text(),
    square_version: model.text(),
    location_id: model.text().nullable(),
    state: model.text(),
    square_customer_id: model.text().nullable(),
    total_minor: model.number().nullable(),
    currency: model.text().nullable(),
  })
  .indexes([{ on: ["binding_id", "square_order_id"], unique: true }])

/** A Square payment as recorded (never created) by Medusa. */
export const SquareExternalPayment = model
  .define("square_external_payment", {
    id: model.id({ prefix: "sqpay" }).primaryKey(),
    binding_id: model.text(),
    payment_id: model.text(),
    square_order_id: model.text(),
    location_id: model.text().nullable(),
    amount_minor: model.number(),
    currency: model.text(),
    status: model.text(),
    source_updated_at: model.dateTime(),
  })
  .indexes([{ on: ["binding_id", "payment_id"], unique: true }])

export const SquareExternalRefund = model
  .define("square_external_refund", {
    id: model.id({ prefix: "sqref" }).primaryKey(),
    binding_id: model.text(),
    refund_id: model.text(),
    payment_id: model.text(),
    square_order_id: model.text().nullable(),
    amount_minor: model.number(),
    currency: model.text(),
    status: model.text(),
    source_updated_at: model.dateTime(),
  })
  .indexes([{ on: ["binding_id", "refund_id"], unique: true }])

/** A Square customer linked to an existing Medusa customer by email. Medusa never creates a customer from Square. */
export const SquareCustomerMap = model
  .define("square_customer_map", {
    id: model.id({ prefix: "sqcus" }).primaryKey(),
    binding_id: model.text(),
    square_customer_id: model.text(),
    square_version: model.text(),
    /** SHA-256 of the normalized email; the address itself is not stored here. */
    email_hash: model.text().nullable(),
    customer_id: model.text().nullable(),
    square_deleted: model.boolean().default(false),
  })
  .indexes([{ on: ["binding_id", "square_customer_id"], unique: true }])

/** Something the sync refused to decide alone; staff resolve it from the dashboard. */
export const SquareConflict = model
  .define("square_conflict", {
    id: model.id({ prefix: "sqcfl" }).primaryKey(),
    binding_id: model.text(),
    kind: model.text(),
    subject: model.text(),
    detail: model.json(),
    status: model.enum(["open", "resolved"]),
    occurrences: model.number().default(1),
  })
  .indexes([{ on: ["binding_id", "kind", "subject"], unique: true }])
